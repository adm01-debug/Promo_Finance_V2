import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Execuções dos jobs agendados (pg_cron) registradas em public.cron_job_logs.
 *
 * Por que existe: o pg_cron grava "sucesso" no seu próprio catálogo mesmo quando
 * a função chamada devolve erro — a causa raiz só fica em
 * `cron_job_logs.error_message`, que até agora não aparecia em nenhuma tela.
 * Leitura restrita a admin pela policy "Admins can view cron logs"
 * (has_role(uid(), 'admin')).
 */
export interface CronJobLogRow {
  id: string;
  job_name: string;
  executed_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  success: boolean | null;
  error_message: string | null;
}

/** Agregado por job no período consultado. */
export interface CronJobResumo {
  jobName: string;
  execucoes: number;
  falhas: number;
  ultimaExecucao: string;
  ultimoErro: string | null;
  duracaoMediaMs: number | null;
}

/** Teto de linhas lidas: o dispatcher da SEFAZ roda a cada 15 min (~96/dia). */
const LIMITE_LINHAS = 600;

function diasAtras(dias: number): string {
  return new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
}

export function agruparPorJob(rows: CronJobLogRow[]): CronJobResumo[] {
  const mapa = new Map<string, CronJobResumo & { somaDuracao: number; comDuracao: number }>();

  for (const row of rows) {
    const atual = mapa.get(row.job_name) ?? {
      jobName: row.job_name,
      execucoes: 0,
      falhas: 0,
      ultimaExecucao: row.executed_at,
      ultimoErro: null,
      duracaoMediaMs: null,
      somaDuracao: 0,
      comDuracao: 0,
    };

    atual.execucoes += 1;
    if (row.success !== true) {
      atual.falhas += 1;
      if (!atual.ultimoErro && row.error_message) atual.ultimoErro = row.error_message;
    }
    if (row.executed_at > atual.ultimaExecucao) atual.ultimaExecucao = row.executed_at;
    if (row.duration_ms != null) {
      atual.somaDuracao += row.duration_ms;
      atual.comDuracao += 1;
    }

    mapa.set(row.job_name, atual);
  }

  return [...mapa.values()]
    .map(({ somaDuracao, comDuracao, ...resumo }) => ({
      ...resumo,
      duracaoMediaMs: comDuracao > 0 ? Math.round(somaDuracao / comDuracao) : null,
    }))
    .sort((a, b) => b.falhas - a.falhas || b.execucoes - a.execucoes);
}

export function useCronJobLogs(dias: number) {
  const query = useQuery<CronJobLogRow[]>({
    queryKey: ['cron-job-logs', dias],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cron_job_logs')
        .select('id, job_name, executed_at, completed_at, duration_ms, success, error_message')
        .gte('executed_at', diasAtras(dias))
        .order('executed_at', { ascending: false })
        .limit(LIMITE_LINHAS);

      if (error) throw error;
      return (data ?? []) as CronJobLogRow[];
    },
    staleTime: 60_000,
  });

  const resumos = useMemo(() => agruparPorJob(query.data ?? []), [query.data]);
  const rows = query.data ?? [];

  return {
    rows,
    resumos,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
    truncado: rows.length >= LIMITE_LINHAS,
  };
}
