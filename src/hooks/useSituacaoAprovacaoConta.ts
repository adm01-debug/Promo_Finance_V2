import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface SituacaoAprovacaoConta {
  /** A aprovação que existe cobre o pagamento neste dia. */
  liberada: boolean;
  /** Maior entre a conta, a ordem de compra e a soma do dia do fornecedor. */
  valor_na_alcada: number;
  limite_analista: number;
}

/**
 * Pergunta ao banco se a aprovação de uma conta de fornecedor ainda vale. Outra conta do
 * mesmo fornecedor pode ter levado a soma do dia para a faixa da Diretora Financeira.
 */
export function useSituacaoAprovacaoConta(
  contaId: string | undefined,
  dia: string | undefined,
  enabled: boolean
) {
  return useQuery({
    queryKey: ['situacao-aprovacao-conta', contaId, dia],
    queryFn: async () => {
      if (!contaId) return null;
      const { data, error } = await supabase.rpc('situacao_aprovacao_conta', {
        p_conta_pagar_id: contaId,
        p_dia: dia || undefined,
      });
      if (error) throw error;
      return data as unknown as SituacaoAprovacaoConta;
    },
    enabled: enabled && !!contaId,
    staleTime: 0,
  });
}
