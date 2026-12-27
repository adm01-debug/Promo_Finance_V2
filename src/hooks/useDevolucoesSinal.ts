import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { formatCurrency } from '@/lib/formatters';
import { notify } from '@/lib/notify';

/** Mensagens do banco traduzidas para o que o Financeiro precisa fazer. */
const MENSAGENS: Record<string, string> = {
  sem_permissao: 'Só o Financeiro registra ou anula devolução de sinal.',
  motivo_obrigatorio: 'Informe o motivo.',
  titulo_nao_encontrado: 'Título não encontrado nesta empresa.',
  nada_a_devolver: 'Este pedido não tem valor recebido a devolver, ou tudo já está em devolução.',
  pedido_com_clientes_diferentes:
    'Há títulos com este número de pedido em clientes diferentes. Corrija os títulos antes de devolver.',
  devolucao_ja_paga_ou_anulada: 'Esta devolução já teve pagamento ou já foi anulada.',
};

function mensagem(erro: Error): string {
  return MENSAGENS[erro.message] ?? erro.message;
}

/** Vírgula, parênteses, aspas e curinga mudam o filtro `.or()` do PostgREST. */
export function limparBusca(texto: string): string {
  return texto
    .replace(/[,()"'\\%*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ResultadoRegistro {
  devolucao_id: string;
  conta_pagar_id: string;
  valor: number;
  titulos_em_aberto: number;
}

export function useTitulosRecebidos(busca: string) {
  const { currentEmpresaId } = useAuth();
  const termo = limparBusca(busca);
  return useQuery({
    queryKey: ['devolucoes-sinal', 'titulos', currentEmpresaId ?? 'all', termo],
    enabled: termo.length >= 2,
    queryFn: async () => {
      let query = supabase
        .from('contas_receber')
        .select('id, descricao, pedido_numero, cliente_nome, valor, valor_recebido, status')
        .is('deleted_at', null)
        .in('status', ['pago', 'recebido', 'parcial'])
        .or(
          ['pedido_numero', 'cliente_nome', 'numero_documento', 'descricao']
            .map((coluna) => `${coluna}.ilike."%${termo}%"`)
            .join(',')
        )
        .order('created_at', { ascending: false })
        .limit(20);
      if (currentEmpresaId) query = query.eq('empresa_id', currentEmpresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useDevolucoesSinal() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['devolucoes-sinal', 'lista', currentEmpresaId ?? 'all'],
    queryFn: async () => {
      let query = supabase
        .from('devolucoes_sinal')
        .select('*, historico:devolucoes_sinal_historico(id, acao, detalhe, criado_em)')
        .order('criado_em', { ascending: false })
        .limit(200);
      if (currentEmpresaId) query = query.eq('empresa_id', currentEmpresaId);
      const { data, error } = await query;
      if (error) throw error;
      const devolucoes = data ?? [];
      if (devolucoes.length === 0) return [];

      const { data: pedidos, error: erroPedidos } = await supabase
        .from('solicitacoes_aprovacao')
        .select('conta_pagar_id, status, solicitado_em')
        .in(
          'conta_pagar_id',
          devolucoes.map((d) => d.conta_pagar_id)
        )
        .order('solicitado_em', { ascending: true });
      if (erroPedidos) throw erroPedidos;
      // A solicitação mais recente decide, como em Contas a Pagar.
      const aprovacao = new Map((pedidos ?? []).map((p) => [p.conta_pagar_id, p.status]));
      return devolucoes.map((d) => ({ ...d, aprovacao: aprovacao.get(d.conta_pagar_id) ?? null }));
    },
  });
}

export type DevolucaoSinal = NonNullable<ReturnType<typeof useDevolucoesSinal>['data']>[number];

function useInvalidar() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['devolucoes-sinal'] });
    void queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
  };
}

export function useRegistrarDevolucao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (input: { contaReceberId: string; motivo: string; dataPrevista: string }) => {
      const { data, error } = await supabase.rpc('registrar_devolucao_sinal', {
        p_conta_receber_id: input.contaReceberId,
        p_motivo: input.motivo,
        p_data_prevista: input.dataPrevista,
      });
      if (error) throw error;
      return data as unknown as ResultadoRegistro;
    },
    onSuccess: (r) => {
      invalidar();
      notify.ok(`Devolução de ${formatCurrency(r.valor)} registrada`, {
        description: 'Falta pedir a aprovação e pagar.',
      });
      if (r.titulos_em_aberto > 0) {
        notify.warn(
          `Este pedido ainda tem ${r.titulos_em_aberto} título(s) em cobrança: cancele em Contas a Receber.`
        );
      }
    },
    onError: (e: Error) =>
      notify.err('Não foi possível registrar a devolução', { description: mensagem(e) }),
  });
}

export function useAnularDevolucao() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (input: { devolucaoId: string; motivo: string }) => {
      const { error } = await supabase.rpc('anular_devolucao_sinal', {
        p_devolucao_id: input.devolucaoId,
        p_motivo: input.motivo,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      notify.ok('Registro anulado');
    },
    onError: (e: Error) => notify.err('Não foi possível anular', { description: mensagem(e) }),
  });
}
