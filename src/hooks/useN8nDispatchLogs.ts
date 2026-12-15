import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const LIMITE_LOGS_N8N = 100;

export interface N8nDispatchLog {
  id: string;
  config_id: string | null;
  event_type: string;
  risk_score: number | null;
  success: boolean;
  response_status: number | null;
  attempt: number;
  duration_ms: number | null;
  error: string | null;
  created_at: string;
}

export interface N8nDispatchLogsFiltros {
  /** UUID da config em `n8n_workflow_configs`; vazio = todas. */
  configId?: string;
  apenasFalhas?: boolean;
}

function mensagem(err: unknown): string {
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message);
  // RLS: a policy "Admins e managers visualizam logs n8n" é a única da tabela.
  if (/row-level security|permission denied/i.test(msg)) {
    return 'Só admin ou manager pode ver os logs de disparo do n8n.';
  }
  return msg;
}

/**
 * Últimos disparos da edge function `n8n-dispatch` (tabela `n8n_dispatch_logs`,
 * escrita só pelo service role). Payload e corpo da resposta ficam de fora: a
 * tela mostra o resultado do envio, não o conteúdo do evento.
 */
export function useN8nDispatchLogs({ configId, apenasFalhas }: N8nDispatchLogsFiltros = {}) {
  const lista = useQuery({
    queryKey: ['n8n-dispatch-logs', configId ?? null, apenasFalhas ?? false],
    queryFn: async (): Promise<N8nDispatchLog[]> => {
      let consulta = supabase
        .from('n8n_dispatch_logs')
        .select(
          'id, config_id, event_type, risk_score, success, response_status, attempt, duration_ms, error, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(LIMITE_LOGS_N8N);
      if (configId) consulta = consulta.eq('config_id', configId);
      if (apenasFalhas) consulta = consulta.eq('success', false);
      const { data, error } = await consulta;
      if (error) throw error;
      return (data ?? []) as N8nDispatchLog[];
    },
  });

  return {
    logs: lista.data ?? [],
    carregando: lista.isLoading,
    erro: lista.isError ? mensagem(lista.error) : null,
    recarregar: lista.refetch,
    atualizando: lista.isFetching && !lista.isLoading,
  };
}
