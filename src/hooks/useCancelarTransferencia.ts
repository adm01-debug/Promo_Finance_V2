import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export interface PedidoCancelamento {
  id: string;
  transferencia_id: string;
  valor: number;
  motivo: string;
  pedido_por: string;
  pedido_em: string;
  descricao: string;
  quem: string;
}

const CHAVE = 'pedidos-cancelar-transferencia';

export function usePedidosCancelamento() {
  return useQuery({
    queryKey: [CHAVE],
    queryFn: async (): Promise<PedidoCancelamento[]> => {
      const { data, error } = await supabase
        .from('transferencias_canceladas')
        .select('*, transferencia:transferencias(descricao)')
        .eq('status', 'pendente')
        .order('pedido_em');
      if (error) throw error;
      const ids = [...new Set((data ?? []).map((p) => p.pedido_por))];
      const perfis = ids.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
        : { data: [], error: null };
      if (perfis.error) throw perfis.error;
      const nomes = new Map((perfis.data ?? []).map((p) => [p.id, p.full_name || p.email]));
      return (data ?? []).map(({ transferencia, ...p }) => ({
        ...p,
        descricao: transferencia?.descricao || 'Transferência entre contas',
        quem: nomes.get(p.pedido_por) ?? 'Outra pessoa',
      }));
    },
  });
}

/** O banco responde em português; só o código da alçada precisa de tradução. */
const explicar = (erro: Error) =>
  erro.message === 'alcada_insuficiente'
    ? 'Este valor precisa da confirmação da Diretora Financeira ou de um sócio.'
    : erro.message;

function useAcao<T>(acao: (p: T) => Promise<string>, falha: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acao,
    onSuccess: (mensagem) => toast.success(mensagem),
    onError: (erro: Error) => toast.error(falha, { description: explicar(erro) }),
    // Também na falha: outra pessoa pode ter decidido antes.
    onSettled: () => {
      for (const chave of [CHAVE, 'transferencias', 'movimentacoes', 'contas-bancarias', 'views'])
        void queryClient.invalidateQueries({ queryKey: [chave] });
      void queryClient.invalidateQueries({ queryKey: ['promo-finance', 'dashboard'] });
    },
  });
}

export function usePedirCancelamento() {
  return useAcao(async (p: { transferenciaId: string; motivo: string }) => {
    const { error } = await supabase.rpc('pedir_cancelar_transferencia', {
      p_transferencia_id: p.transferenciaId,
      p_motivo: p.motivo,
    });
    if (error) throw new Error(error.message);
    return 'Pedido enviado. Outra pessoa precisa confirmar, em Aprovações.';
  }, 'O pedido não foi enviado');
}

export function useDecidirCancelamento() {
  return useAcao(async (p: { pedidoId: string; confirmar: boolean; motivo?: string }) => {
    const { data, error } = await supabase.rpc('decidir_cancelar_transferencia', {
      p_pedido_id: p.pedidoId,
      p_confirmar: p.confirmar,
      p_motivo: p.motivo,
    });
    if (error) throw new Error(error.message);
    const status = (data as { status?: string } | null)?.status;
    if (status === 'confirmado') return 'Transferência cancelada. O saldo das duas contas voltou.';
    return status === 'cancelado' ? 'Pedido cancelado' : 'Pedido recusado';
  }, 'A decisão não foi gravada');
}
