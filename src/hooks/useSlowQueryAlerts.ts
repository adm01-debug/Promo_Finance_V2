import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Consultas lentas do banco (`public.slow_query_alerts`), gravadas de hora em
 * hora pelo cron `capture-slow-queries` (`SELECT public.capture_slow_queries()`).
 *
 * Por que existe: eram 8.948 capturas em 30 dias — 4.130 críticas, a pior com
 * 63 s — e nenhuma tela lia a tabela; só dava para saber rodando SQL à mão.
 * Leitura só de admin, pela policy "Admins podem visualizar slow_query_alerts".
 *
 * Cada captura é um retrato acumulado do `pg_stat_statements`, então o estado
 * atual é a captura mais recente (poucas linhas); o histórico entra só como
 * contagem, para não esbarrar no teto de linhas do PostgREST.
 */
export type SeveridadeConsulta = 'critical' | 'warning' | 'info';

export interface ConsultaLenta {
  id: string;
  queryid: number;
  query_normalized: string;
  calls: number;
  mean_exec_ms: number;
  total_exec_ms: number;
  max_exec_ms: number;
  rows_returned: number;
  severity: string;
  captured_at: string;
}

export const JANELA_DIAS = 7;
const LIMITE_LINHAS = 200;

const COLUNAS =
  'id, queryid, query_normalized, calls, mean_exec_ms, total_exec_ms, max_exec_ms, rows_returned, severity, captured_at';

export function formatarDuracao(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
  return `${Math.round(ms)} ms`;
}

function desde(dias: number): string {
  return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
}

export function useSlowQueryAlerts() {
  const query = useQuery<{
    capturadoEm: string | null;
    consultas: ConsultaLenta[];
    capturasCriticasJanela: number;
  }>({
    queryKey: ['slow-query-alerts', JANELA_DIAS],
    queryFn: async () => {
      const { data: ultima, error: erroUltima } = await supabase
        .from('slow_query_alerts')
        .select('captured_at')
        .order('captured_at', { ascending: false })
        .limit(1);
      if (erroUltima) throw erroUltima;

      const capturadoEm = ultima?.[0]?.captured_at ?? null;
      if (!capturadoEm) return { capturadoEm: null, consultas: [], capturasCriticasJanela: 0 };

      const [atuais, criticas] = await Promise.all([
        supabase
          .from('slow_query_alerts')
          .select(COLUNAS)
          .eq('captured_at', capturadoEm)
          .order('max_exec_ms', { ascending: false })
          .limit(LIMITE_LINHAS),
        supabase
          .from('slow_query_alerts')
          .select('id', { count: 'exact', head: true })
          .eq('severity', 'critical')
          .gte('captured_at', desde(JANELA_DIAS)),
      ]);
      if (atuais.error) throw atuais.error;
      if (criticas.error) throw criticas.error;

      const consultas = ((atuais.data ?? []) as ConsultaLenta[]).map((c) => ({
        ...c,
        mean_exec_ms: Number(c.mean_exec_ms),
        total_exec_ms: Number(c.total_exec_ms),
        max_exec_ms: Number(c.max_exec_ms),
      }));

      return { capturadoEm, consultas, capturasCriticasJanela: criticas.count ?? 0 };
    },
    staleTime: 60_000,
  });

  return {
    capturadoEm: query.data?.capturadoEm ?? null,
    consultas: query.data?.consultas ?? [],
    capturasCriticasJanela: query.data?.capturasCriticasJanela ?? 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
