import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { handleEdgeError } from '@/lib/edge-function-error';
import { invokeAsaas } from './useAsaas.helpers';

export interface AnaliseRiscoCliente {
  id: string;
  cliente_id: string;
  score_risco: number;
  faixa_risco: string;
  recomendacao: string | null;
  created_at: string;
}

/** Histórico exibido no card: a análise mais recente + as anteriores para comparação. */
const LIMITE_HISTORICO = 10;

export const riscoCreditoKey = (clienteId: string | undefined) =>
  ['asaas-credit-risk', clienteId] as const;

export function useRiscoCreditoCliente(clienteId: string | undefined, enabled = true) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: riscoCreditoKey(clienteId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('asaas_credit_risk_analysis')
        .select('id,cliente_id,score_risco,faixa_risco,recomendacao,created_at')
        .eq('cliente_id', clienteId as string)
        .order('created_at', { ascending: false })
        .limit(LIMITE_HISTORICO);
      if (error) throw error;
      return (data ?? []) as AnaliseRiscoCliente[];
    },
    enabled: !!clienteId && enabled,
    staleTime: 60 * 1000,
  });

  const analisar = useMutation({
    mutationFn: () => invokeAsaas('analisar_risco_cliente', { cliente_id: clienteId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: riscoCreditoKey(clienteId) });
      toast.success('Análise de risco concluída');
    },
    onError: (e) => handleEdgeError(e, 'Erro ao analisar risco do cliente'),
  });

  return {
    analises: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    analisar: () => analisar.mutate(),
    isAnalisando: analisar.isPending,
  };
}
