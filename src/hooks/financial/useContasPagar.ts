import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import type { Database } from '@/integrations/supabase/types';
import { STALE_TIMES, manterPaginaAnterior } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { toast } from 'sonner';
import { mensagemContaDuplicada } from '@/lib/contaDuplicada';
import { logger } from '@/lib/logger';
import { sounds } from '@/lib/sound-feedback';
import { ConflitoVersaoError, updateComLockOtimista } from '@/lib/optimistic-lock';
import { sel, type StatusPagamento } from './types';
import type { ContasPagarPainelRow } from './views.types';
import { parseContasPagarRows } from './views.schemas';
import { padraoIlikeContem } from '@/lib/postgrest-filtros';

/** Tamanho de cada página lida da view. */
const PAGINA_CONTAS_PAGAR = 1000;
/** Trava de segurança contra laço infinito — não é mais limite de dados. */
const MAX_PAGINAS_CONTAS_PAGAR = 10_000;

/**
 * Resultado do agregado com o tamanho real do conjunto no servidor.
 * `truncado` só é true se a trava de páginas for atingida, caso em que o
 * consumidor precisa avisar que o KPI está incompleto.
 */
export interface ContasPagarAgregado {
  rows: ContasPagarPainelRow[];
  total: number;
  truncado: boolean;
}

/** `enabled: false` impede a busca (ex.: tela que exige empresa e ainda não tem). */
export interface OpcoesConsultaFinanceira {
  enabled?: boolean;
}

export function useContasPagar(empresaId?: string, opcoes: OpcoesConsultaFinanceira = {}) {
  return useQuery<ContasPagarAgregado>({
    queryKey: queryKeys.contasPagar.agregado(empresaId),
    enabled: opcoes.enabled ?? true,
    queryFn: async () => {
      // Este hook é consumido como agregado (KPIs do painel, tesouraria,
      // fluxo de caixa contábil), não como lista paginada — a tabela usa
      // useContasPagarPaginated. Com `.limit(1000)` fixo, uma empresa com mais
      // de mil contas via o "total a pagar" encolher sem nenhum aviso. Lê em
      // páginas até o fim usando `count: 'exact'` na primeira página para
      // saber o tamanho real do conjunto, de modo que o corte depende do
      // servidor e não de um teto arbitrário: se o conjunto tiver 20.001
      // linhas, o KPI continua correto. Ordena também por id para que o corte
      // entre páginas seja estável quando houver vencimentos iguais.
      const linhas: unknown[] = [];
      let total = Number.POSITIVE_INFINITY;
      let pagina = 0;
      let terminou = false;

      for (; pagina < MAX_PAGINAS_CONTAS_PAGAR; pagina += 1) {
        const inicio = pagina * PAGINA_CONTAS_PAGAR;
        if (inicio >= total) {
          terminou = true;
          break;
        }

        let query = supabaseDyn
          .from('vw_contas_pagar_painel')
          .select(sel('*'), pagina === 0 ? { count: 'exact' } : undefined)
          .order('data_vencimento', { ascending: true })
          .order('id', { ascending: true })
          .range(inicio, inicio + PAGINA_CONTAS_PAGAR - 1);

        if (empresaId && empresaId !== 'all') {
          query = query.eq('empresa_id', empresaId);
        }

        const { data, error, count } = await query;
        if (error) throw error;

        if (pagina === 0 && typeof count === 'number') total = count;

        const lote = (data ?? []) as unknown[];
        linhas.push(...lote);
        if (lote.length < PAGINA_CONTAS_PAGAR) {
          terminou = true;
          break;
        }
      }

      const truncado = !terminou && linhas.length < total;
      if (truncado) {
        logger.warn('useContasPagar: trava de paginas atingida, KPIs podem estar parciais', {
          empresaId,
          linhas: linhas.length,
          total,
          paginas: MAX_PAGINAS_CONTAS_PAGAR,
        });
      }

      return {
        rows: parseContasPagarRows(linhas),
        total: Number.isFinite(total) ? total : linhas.length,
        truncado,
      };
    },
    staleTime: STALE_TIMES.financial,
  });
}

export interface PaginatedContasPagarParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  centroCustoId?: string;
  empresaId?: string;
  contaBancariaId?: string;
}

export function useContasPagarPaginated(params: PaginatedContasPagarParams) {
  const { page, pageSize, search, status, centroCustoId, empresaId, contaBancariaId } = params;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  return useQuery({
    queryKey: queryKeys.contasPagar.paginated({
      page,
      pageSize,
      search,
      status,
      centroCustoId,
      empresaId,
      contaBancariaId,
    }),
    queryFn: async () => {
      let countQuery = supabase
        .from('contas_pagar')
        .select('*', { count: 'exact', head: true })
        // CP-08: títulos excluídos ficam com deleted_at e continuam fora dos
        // KPIs/contadores de pendências.
        .is('deleted_at', null);

      // RB-011: fila urgente × diária. `ordem_fila` (0 urgente em aberto, 1
      // diária em aberto, 2 o resto) vem da view; antes da migration a coluna
      // não existe (42703) e a lista cai na ordem de vencimento de sempre.
      const montarDados = (comFila: boolean) => {
        let q = supabase.from('vw_contas_pagar_painel').select('*');
        if (comFila) q = q.order('ordem_fila', { ascending: true });
        q = q.order('data_vencimento', { ascending: true }).range(from, to);

        if (search) {
          const termo = padraoIlikeContem(search);
          q = q.or(`fornecedor_nome.ilike.${termo},descricao.ilike.${termo}`);
        }
        if (status && status !== 'all') q = q.eq('status', status as StatusPagamento);
        if (centroCustoId && centroCustoId !== 'all') q = q.eq('centro_custo_id', centroCustoId);
        if (empresaId && empresaId !== 'all') q = q.eq('empresa_id', empresaId);
        if (contaBancariaId && contaBancariaId !== 'all') {
          q = q.eq('conta_bancaria_id', contaBancariaId);
        }
        return q;
      };

      if (search) {
        const termo = padraoIlikeContem(search);
        countQuery = countQuery.or(`fornecedor_nome.ilike.${termo},descricao.ilike.${termo}`);
      }
      if (status && status !== 'all') {
        countQuery = countQuery.eq('status', status as StatusPagamento);
      }
      if (centroCustoId && centroCustoId !== 'all') {
        countQuery = countQuery.eq('centro_custo_id', centroCustoId);
      }
      if (empresaId && empresaId !== 'all') {
        countQuery = countQuery.eq('empresa_id', empresaId);
      }
      if (contaBancariaId && contaBancariaId !== 'all') {
        countQuery = countQuery.eq('conta_bancaria_id', contaBancariaId);
      }

      const [countResult, dataComFila] = await Promise.all([countQuery, montarDados(true)]);
      const dataResult =
        dataComFila.error?.code === '42703' ? await montarDados(false) : dataComFila;

      if (countResult.error) throw countResult.error;
      if (dataResult.error) throw dataResult.error;

      return {
        data: dataResult.data ?? [],
        totalCount: countResult.count || 0,
        totalPages: Math.ceil((countResult.count || 0) / pageSize),
      };
    },
    staleTime: STALE_TIMES.financial,
    meta: { escopo: empresaId },
    placeholderData: manterPaginaAnterior(empresaId),
  });
}

export function useCreateContaPagar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Database['public']['Tables']['contas_pagar']['Insert']>) => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error('Não autenticado');

      // user_id é a coluna real em produção (created_by nunca existiu — CP-01);
      // cast de fronteira porque o schema tipado está defasado.
      const { error } = await supabase.from('contas_pagar').insert([
        {
          ...data,
          user_id: session.user.id,
          status: data.status || 'pendente',
        } as unknown as Database['public']['Tables']['contas_pagar']['Insert'],
      ]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() });
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Error creating conta pagar:', error);
      const duplicada = mensagemContaDuplicada(error);
      if (duplicada) toast.error('Conta não salva: já existe', { description: duplicada });
      else toast.error('Erro ao salvar conta a pagar');
      sounds.error();
    },
  });
}

export function useUpdateContaPagar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      expected_updated_at,
      ...data
    }: { id: string; expected_updated_at: string | null } & Partial<
      Database['public']['Tables']['contas_pagar']['Update']
    >) => {
      return await updateComLockOtimista('contas_pagar', id, expected_updated_at, data);
    },
    onSuccess: async () => {
      // Aguarda o refetch antes de liberar o UI: reabrir a conta com a lista
      // ainda desatualizada mandaria a versão antiga e geraria falso conflito.
      await queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() });
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Error updating conta pagar:', error);
      if (error instanceof ConflitoVersaoError) {
        toast.error('Esta conta foi alterada por outra pessoa. Revise e salve novamente.');
        queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() });
      } else {
        const duplicada = mensagemContaDuplicada(error);
        if (duplicada) toast.error('Conta não salva: já existe', { description: duplicada });
        else toast.error(error.message || 'Erro ao salvar conta a pagar');
      }
      sounds.error();
    },
  });
}

export function useDeleteContaPagar() {
  const queryClient = useQueryClient();
  return useMutation({
    // D1-CP-08/CP-08: exclusão FÍSICA de título pago apagava o histórico
    // financeiro (e o DELETE nem passava pelo trigger de guarda). O título sai
    // por `deleted_at`, como em movimentacoes: o histórico e a auditoria
    // continuam existindo e a linha pode ser restaurada.
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('contas_pagar')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() });
      toast.success('Conta excluída com sucesso');
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Error deleting conta pagar:', error);
      toast.error('Erro ao excluir conta');
      sounds.error();
    },
  });
}
