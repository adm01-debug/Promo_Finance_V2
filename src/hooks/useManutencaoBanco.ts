/**
 * Ações administrativas de manutenção do banco, todas por RPC admin-only:
 * `admin_run_daily_cleanup`, `admin_preview_drop_old_partitions` /
 * `admin_drop_old_partitions` e `admin_backfill_empresa_id`. As ações que
 * apagam ou gravam exigem confirmação também no banco.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import {
  JOBS_MANUTENCAO,
  mensagemDeErro,
  type LinhaBackfill,
  type LogManutencao,
  type ParticaoPreview,
} from '@/lib/manutencao-banco';

export interface TabelaParticionada {
  tabela: string;
  particoes: number;
}

export interface ResultadoDropParticoes {
  table: string;
  cutoff: string;
  dropped: string[];
  dropped_count: number;
}

async function chamar<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabaseDyn.rpc<T>(fn, args);
  if (error) throw new Error(mensagemDeErro(error));
  return data as T;
}

export function useTabelasParticionadas(habilitado: boolean) {
  return useQuery<TabelaParticionada[]>({
    queryKey: ['manutencao-banco', 'tabelas-particionadas'],
    queryFn: async () =>
      (await chamar<TabelaParticionada[] | null>('admin_tabelas_particionadas')) ?? [],
    enabled: habilitado,
    staleTime: 60_000,
  });
}

/** Execuções recentes das ações de manutenção (policy: só admin lê cron_job_logs). */
export function useLogsManutencao(habilitado: boolean) {
  return useQuery<LogManutencao[]>({
    queryKey: ['manutencao-banco', 'logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cron_job_logs')
        .select('id, job_name, executed_at, duration_ms, success, error_message, result')
        .in('job_name', [...JOBS_MANUTENCAO])
        .order('executed_at', { ascending: false })
        .limit(15);
      if (error) throw error;
      return (data ?? []) as LogManutencao[];
    },
    enabled: habilitado,
    staleTime: 30_000,
  });
}

export function usePreviewParticoes() {
  return useMutation<ParticaoPreview[], Error, { tabela: string; meses: number }>({
    mutationFn: async ({ tabela, meses }) =>
      (await chamar<ParticaoPreview[] | null>('admin_preview_drop_old_partitions', {
        p_table: tabela,
        p_retention_months: meses,
      })) ?? [],
  });
}

export function useRemoverParticoes() {
  const qc = useQueryClient();
  return useMutation<
    ResultadoDropParticoes,
    Error,
    { tabela: string; meses: number; confirmacao: string }
  >({
    mutationFn: ({ tabela, meses, confirmacao }) =>
      chamar<ResultadoDropParticoes>('admin_drop_old_partitions', {
        p_table: tabela,
        p_retention_months: meses,
        p_confirmacao: confirmacao,
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['manutencao-banco'] });
    },
  });
}

export function useLimpezaDiaria() {
  const qc = useQueryClient();
  return useMutation<LogManutencao | null, Error, void>({
    mutationFn: () => chamar<LogManutencao | null>('admin_run_daily_cleanup'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['manutencao-banco', 'logs'] });
    },
  });
}

export function useBackfillEmpresa() {
  const qc = useQueryClient();
  return useMutation<LinhaBackfill[], Error, { dryRun: boolean; confirmacao?: string }>({
    mutationFn: async ({ dryRun, confirmacao }) =>
      (await chamar<LinhaBackfill[] | null>('admin_backfill_empresa_id', {
        _dry_run: dryRun,
        p_confirmacao: confirmacao ?? null,
      })) ?? [],
    onSettled: (_d, _e, vars) => {
      if (!vars.dryRun) void qc.invalidateQueries({ queryKey: ['manutencao-banco', 'logs'] });
    },
  });
}
