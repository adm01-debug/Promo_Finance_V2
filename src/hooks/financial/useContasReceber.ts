import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES, manterPaginaAnterior } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import type { OpcoesConsultaFinanceira } from './useContasPagar';
import { logger } from '@/lib/logger';
import type { StatusPagamento } from './types';
import type { ContasReceberPainelRow } from './views.types';
import { parseContasReceberRows } from './views.schemas';
import { padraoIlikeContem } from '@/lib/postgrest-filtros';

/** Tamanho de cada página lida da view. */
const PAGINA_CONTAS_RECEBER = 1000;
/** Trava de segurança contra laço infinito — não é mais limite de dados. */
const MAX_PAGINAS_CONTAS_RECEBER = 10_000;

/**
 * Resultado do agregado com o tamanho real do conjunto no servidor.
 * `truncado` só é true se a trava de páginas for atingida, caso em que o
 * consumidor precisa avisar que o KPI está incompleto.
 */
export interface ContasReceberAgregado {
  rows: ContasReceberPainelRow[];
  total: number;
  truncado: boolean;
}

export function useContasReceber(
  empresaId?: string,
  opcoes: OpcoesConsultaFinanceira = {}
) {
  return useQuery<ContasReceberAgregado>({
    queryKey: queryKeys.contasReceber.agregado(empresaId),
    enabled: opcoes.enabled ?? true,
    queryFn: async () => {
      // Mesmo defeito corrigido em useContasPagar: este hook é consumido como
      // agregado (KPIs do painel de receber, BI, dashboards, demonstrativos,
      // tesouraria, conciliação) e não como lista paginada — a tabela usa
      // useContasReceberPaginated. Com `.limit(1000)` fixo, acima de mil
      // títulos os totais encolhiam sem aviso. Lê em páginas até o fim usando
      // `count: 'exact'` na primeira página para saber o tamanho real do
      // conjunto, de modo que o corte depende do servidor e não de um teto
      // arbitrário. Ordena também por id para que o corte entre páginas seja
      // estável quando houver vencimentos iguais.
      const linhas: unknown[] = [];
      let total = Number.POSITIVE_INFINITY;
      let pagina = 0;
      let terminou = false;

      for (; pagina < MAX_PAGINAS_CONTAS_RECEBER; pagina += 1) {
        const inicio = pagina * PAGINA_CONTAS_RECEBER;
        if (inicio >= total) {
          terminou = true;
          break;
        }

        let query = supabase
          .from('vw_contas_receber_painel')
          .select('*', pagina === 0 ? { count: 'exact' } : undefined)
          .order('data_vencimento', { ascending: true })
          .order('id', { ascending: true })
          .range(inicio, inicio + PAGINA_CONTAS_RECEBER - 1);

        if (empresaId && empresaId !== 'all') {
          query = query.eq('empresa_id', empresaId);
        }

        const { data, error, count } = await query;
        if (error) throw error;

        if (pagina === 0 && typeof count === 'number') total = count;

        const lote = (data ?? []) as unknown[];
        linhas.push(...lote);
        if (lote.length < PAGINA_CONTAS_RECEBER) {
          terminou = true;
          break;
        }
      }

      const truncado = !terminou && linhas.length < total;
      if (truncado) {
        logger.warn('useContasReceber: trava de paginas atingida, totais podem estar parciais', {
          empresaId,
          linhas: linhas.length,
          total,
          paginas: MAX_PAGINAS_CONTAS_RECEBER,
        });
      }

      return {
        rows: parseContasReceberRows(linhas),
        total: Number.isFinite(total) ? total : linhas.length,
        truncado,
      };
    },
    staleTime: STALE_TIMES.financial,
  });
}

export interface PaginatedContasReceberParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  centroCustoId?: string;
  empresaId?: string;
  contaBancariaId?: string;
}

export function useContasReceberPaginated(params: PaginatedContasReceberParams) {
  const { page, pageSize, search, status, centroCustoId, empresaId, contaBancariaId } = params;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  return useQuery({
    queryKey: queryKeys.contasReceber.paginated({
      page,
      pageSize,
      search,
      status,
      centroCustoId,
      empresaId,
      contaBancariaId,
    }),
    queryFn: async () => {
      let countQuery = supabase.from('contas_receber').select('*', { count: 'exact', head: true });

      let dataQuery = supabase
        .from('contas_receber')
        .select(
          `
          *,
          centros_custo:centro_custo_id (nome, codigo),
          contas_bancarias:conta_bancaria_id (banco),
          clientes:cliente_id (razao_social, nome_fantasia, score)
        `
        )
        .order('data_vencimento', { ascending: true })
        .range(from, to);

      if (search) {
        const termo = padraoIlikeContem(search);
        const searchFilter = `cliente_nome.ilike.${termo},descricao.ilike.${termo}`;
        countQuery = countQuery.or(searchFilter);
        dataQuery = dataQuery.or(searchFilter);
      }
      if (status && status !== 'all') {
        const validStatus = status as StatusPagamento;
        countQuery = countQuery.eq('status', validStatus);
        dataQuery = dataQuery.eq('status', validStatus);
      }
      if (centroCustoId && centroCustoId !== 'all') {
        countQuery = countQuery.eq('centro_custo_id', centroCustoId);
        dataQuery = dataQuery.eq('centro_custo_id', centroCustoId);
      }
      if (empresaId && empresaId !== 'all') {
        countQuery = countQuery.eq('empresa_id', empresaId);
        dataQuery = dataQuery.eq('empresa_id', empresaId);
      }
      if (contaBancariaId && contaBancariaId !== 'all') {
        countQuery = countQuery.eq('conta_bancaria_id', contaBancariaId);
        dataQuery = dataQuery.eq('conta_bancaria_id', contaBancariaId);
      }

      const [countResult, dataResult] = await Promise.all([countQuery, dataQuery]);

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
