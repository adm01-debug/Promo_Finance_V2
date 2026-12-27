import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export interface PedidoDesfazer {
  id: string;
  status: 'pendente' | 'confirmado' | 'recusado' | 'cancelado';
  motivo: string;
  motivo_decisao: string | null;
  pedido_por: string;
  pedido_em: string;
  decidido_em: string | null;
}

export interface PagamentoDaConta {
  id: string;
  valor: number;
  data: string;
  origem: string | null;
  desfeito: boolean;
  /** Por que não se desfaz por aqui e onde resolver. Nulo = pode pedir. */
  impedimento: { codigo: string; motivo: string; rota: string | null } | null;
  /** O lançamento contrário, quando desfeito. */
  contrario: { id: string; valor: number; data: string; registrado_em: string } | null;
  pedido: PedidoDesfazer | null;
}

export interface PedidoPendente extends PedidoDesfazer {
  conta_pagar_id: string;
  valor: number;
  conta: { descricao: string; fornecedor_nome: string | null } | null;
  quem: string;
}

const CHAVE = 'pagamentos-da-conta';
const CHAVE_PEDIDOS = 'pedidos-desfazer-pagamento';

/** Pagamentos de uma conta, cada um com o seu contrário e o pedido de desfazer. */
export function usePagamentosDaConta(contaId: string, aberto: boolean) {
  return useQuery({
    queryKey: [CHAVE, contaId],
    enabled: aberto,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pagamentos_da_conta', {
        p_conta_pagar_id: contaId,
      });
      if (error) throw error;
      return (data ?? []) as unknown as PagamentoDaConta[];
    },
  });
}

export function usePedidosDesfazer() {
  return useQuery({
    queryKey: [CHAVE_PEDIDOS],
    queryFn: async (): Promise<PedidoPendente[]> => {
      const { data, error } = await supabase
        .from('pagamentos_desfeitos')
        .select('*, conta:contas_pagar(descricao, fornecedor_nome)')
        .eq('status', 'pendente')
        .order('pedido_em');
      if (error) throw error;
      const ids = [...new Set((data ?? []).map((p) => p.pedido_por))];
      const perfis = ids.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
        : { data: [], error: null };
      if (perfis.error) throw perfis.error;
      const nomes = new Map((perfis.data ?? []).map((p) => [p.id, p.full_name || p.email]));
      return (data ?? []).map((p) => ({
        ...p,
        status: p.status as PedidoDesfazer['status'],
        quem: nomes.get(p.pedido_por) ?? 'Usuário',
      }));
    },
  });
}

/** O banco responde em português; só o código da alçada precisa de tradução. */
const explicar = (erro: Error) =>
  erro.message === 'alcada_insuficiente'
    ? 'Este valor precisa da confirmação da Diretora Financeira.'
    : erro.message;

function useAcao<T>(acao: (p: T) => Promise<string>, falha: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acao,
    onSuccess: (mensagem) => toast.success(mensagem),
    onError: (erro: Error) => toast.error(falha, { description: explicar(erro) }),
    // Também na falha: outra pessoa pode ter decidido antes.
    onSettled: () => {
      for (const chave of [CHAVE, CHAVE_PEDIDOS, 'contas-pagar', 'solicitacao-pendente'])
        void queryClient.invalidateQueries({ queryKey: [chave] });
    },
  });
}

export function usePedirDesfazer() {
  return useAcao(async (p: { movimentacaoId: string; motivo: string }) => {
    const { error } = await supabase.rpc('pedir_desfazer_pagamento', {
      p_movimentacao_id: p.movimentacaoId,
      p_motivo: p.motivo,
    });
    if (error) throw new Error(error.message);
    return 'Pedido enviado. Outra pessoa precisa confirmar.';
  }, 'O pedido não foi enviado');
}

export function useDecidirDesfazer() {
  return useAcao(async (p: { pedidoId: string; confirmar: boolean; motivo?: string }) => {
    const { data, error } = await supabase.rpc('decidir_desfazer_pagamento', {
      p_pedido_id: p.pedidoId,
      p_confirmar: p.confirmar,
      p_motivo: p.motivo,
    });
    if (error) throw new Error(error.message);
    const status = (data as { status?: string } | null)?.status;
    if (status === 'confirmado') return 'Pagamento desfeito. A conta voltou a ficar em aberto.';
    return status === 'cancelado' ? 'Pedido cancelado' : 'Pedido recusado';
  }, 'A decisão não foi gravada');
}
