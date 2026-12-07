import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Erros de runtime registrados em public.runtime_error_logs, agrupados por
 * fingerprint para triagem. Leitura e UPDATE (marcar resolvido) liberados pela
 * RLS para admin/manager; a tela é montada em /admin/telemetria (admin).
 */
export interface RuntimeErrorRow {
  id: string;
  error_name: string;
  error_message: string;
  severity: string;
  source: string;
  url: string | null;
  fingerprint: string | null;
  occurrence_count: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved: boolean;
}

export interface RuntimeErrorGrupo {
  chave: string;
  ids: string[];
  error_name: string;
  error_message: string;
  severity: string;
  source: string;
  url: string | null;
  occurrence_count: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved: boolean;
}

/** Teto de linhas lidas por consulta. */
export const LIMITE_LINHAS_ERROS = 500;

const SEVERIDADE_PESO: Record<string, number> = {
  fatal: 4,
  critical: 4,
  error: 3,
  warning: 2,
  info: 1,
};

export function pesoSeveridade(severity: string): number {
  return SEVERIDADE_PESO[severity] ?? 0;
}

/**
 * Agrupa por fingerprint (quando nulo, cai para nome + mensagem). Soma as
 * ocorrências, guarda a severidade mais alta e o primeiro/último registro.
 * O grupo só conta como resolvido se todas as linhas dele estiverem resolvidas.
 */
export function agruparPorFingerprint(rows: RuntimeErrorRow[]): RuntimeErrorGrupo[] {
  const mapa = new Map<string, RuntimeErrorGrupo>();

  for (const row of rows) {
    const chave = row.fingerprint ?? `${row.error_name}::${row.error_message}`;
    const atual = mapa.get(chave);

    if (!atual) {
      mapa.set(chave, {
        chave,
        ids: [row.id],
        error_name: row.error_name,
        error_message: row.error_message,
        severity: row.severity,
        source: row.source,
        url: row.url,
        occurrence_count: row.occurrence_count,
        first_seen_at: row.first_seen_at,
        last_seen_at: row.last_seen_at,
        resolved: row.resolved,
      });
      continue;
    }

    atual.ids.push(row.id);
    atual.occurrence_count += row.occurrence_count;
    atual.resolved = atual.resolved && row.resolved;
    if (pesoSeveridade(row.severity) > pesoSeveridade(atual.severity)) {
      atual.severity = row.severity;
    }
    if (row.first_seen_at < atual.first_seen_at) atual.first_seen_at = row.first_seen_at;
    if (row.last_seen_at > atual.last_seen_at) {
      atual.last_seen_at = row.last_seen_at;
      atual.url = row.url;
    }
  }

  return [...mapa.values()];
}

export function useRuntimeErrorLogs(incluirResolvidos: boolean) {
  const query = useQuery<RuntimeErrorRow[]>({
    queryKey: ['runtime-error-logs', incluirResolvidos],
    queryFn: async () => {
      let consulta = supabase
        .from('runtime_error_logs')
        .select(
          'id, error_name, error_message, severity, source, url, fingerprint, occurrence_count, first_seen_at, last_seen_at, resolved'
        );
      if (!incluirResolvidos) consulta = consulta.eq('resolved', false);

      const { data, error } = await consulta
        .order('last_seen_at', { ascending: false })
        .limit(LIMITE_LINHAS_ERROS);

      if (error) throw error;
      return (data ?? []) as RuntimeErrorRow[];
    },
    staleTime: 60_000,
  });

  const grupos = useMemo(() => agruparPorFingerprint(query.data ?? []), [query.data]);

  return {
    grupos,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
    truncado: (query.data?.length ?? 0) >= LIMITE_LINHAS_ERROS,
  };
}

interface AlterarResolucaoArgs {
  ids: string[];
  resolved: boolean;
  userId: string | null;
}

/** Marca (ou reabre) todas as linhas de um grupo; grava resolved_at/resolved_by. */
export function useAlterarResolucaoErro() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ids, resolved, userId }: AlterarResolucaoArgs) => {
      const { error } = await supabase
        .from('runtime_error_logs')
        .update({
          resolved,
          resolved_at: resolved ? new Date().toISOString() : null,
          resolved_by: resolved ? userId : null,
        })
        .in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['runtime-error-logs'] });
    },
  });
}
