// Alertas do vigia `monitor-health` (cron `monitor-health-check`, a cada 30 min):
// falha de cron em 2 execuções consecutivas e taxa de erro de webhook > 20%
// (supabase/functions/monitor-health/index.ts).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface AlertaVigia {
  id: string;
  titulo: string;
  mensagem: string;
  prioridade: string;
  lido: boolean;
  created_at: string;
}

const LIMITE_LINHAS = 50;

function diasAtras(dias: number): string {
  return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
}

export function useVigiaSaude(dias = 30) {
  const query = useQuery<AlertaVigia[]>({
    queryKey: ['vigia-saude', dias],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alertas')
        .select('id, titulo, mensagem, prioridade, lido, created_at')
        .eq('tipo', 'monitor_health')
        .gte('created_at', diasAtras(dias))
        .order('created_at', { ascending: false })
        .limit(LIMITE_LINHAS);
      if (error) throw error;
      return (data ?? []) as AlertaVigia[];
    },
    staleTime: 60_000,
  });

  const alertas = query.data ?? [];
  return {
    alertas,
    naoLidos: alertas.filter((a) => !a.lido).length,
    ultimo: alertas[0] ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
