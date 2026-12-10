// Achados dos gates de isolamento entre empresas (gate_25/29/31), expostos
// pela RPC admin-only `get_isolamento_tenant_findings`.
import { useQuery } from '@tanstack/react-query';
import { supabaseDyn } from '@/lib/supabase-dynamic';

export type GateIsolamento = 'policy_sem_empresa' | 'rpc_sem_escopo' | 'tabela_sem_indice';

export interface AchadoIsolamento {
  gate: GateIsolamento;
  objeto: string;
  detalhe: string | null;
  extra: string | null;
}

export function useIsolamentoTenant() {
  const query = useQuery<AchadoIsolamento[]>({
    queryKey: ['isolamento-tenant'],
    queryFn: async () => {
      const { data, error } = await supabaseDyn.rpc<AchadoIsolamento[]>(
        'get_isolamento_tenant_findings'
      );
      if (error) throw error;
      return (data as unknown as AchadoIsolamento[]) ?? [];
    },
    staleTime: 5 * 60_000,
  });

  return {
    achados: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
