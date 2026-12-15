import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Divergências do gate de privilégios de RPC do CI (`scripts/security/
 * test-rpc-runtime.ts` → edge function `ci-security-gate-log` →
 * `public.ci_security_gate_events`). O CI só grava quando há divergência, então
 * tabela vazia = gate limpo. Leitura só de admin ("Admins can view CI security
 * gate events").
 */
export interface EventoGateCi {
  id: string;
  function_name: string;
  role_tested: string;
  expected_state: string;
  observed_status: number | null;
  observed_code: string | null;
  severity: string;
  git_sha: string | null;
  workflow_run_url: string | null;
  exception_notes: string | null;
  created_at: string;
}

const LIMITE_LINHAS = 100;

export function useGateSegurancaCi() {
  const query = useQuery<EventoGateCi[]>({
    queryKey: ['gate-seguranca-ci', LIMITE_LINHAS],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ci_security_gate_events')
        .select(
          'id, function_name, role_tested, expected_state, observed_status, observed_code, severity, git_sha, workflow_run_url, exception_notes, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(LIMITE_LINHAS);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  return {
    eventos: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
