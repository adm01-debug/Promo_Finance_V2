import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';
import { toISOLocal } from '@/lib/formatters';

/**
 * Série diária de bloat por tabela (`public.bloat_snapshots`, gravada todos os
 * dias pelo cron `snapshot-table-bloat-daily`, 90 dias de retenção).
 *
 * Por que SELECT direto e não a RPC `get_bloat_snapshots`: o EXECUTE da RPC foi
 * revogado de `authenticated` (migration 20260826050000). A leitura da tabela
 * continua liberada só para admin pela policy "Admins podem consultar snapshots
 * de bloat" (`has_role(uid, 'admin')`).
 */
export interface BloatSnapshotRow {
  id: string;
  snapshot_date: string;
  table_name: string;
  live_rows: number;
  dead_rows: number;
  dead_ratio_pct: number;
  total_size_bytes: number;
  total_size_pretty: string | null;
  last_autovacuum: string | null;
  last_vacuum: string | null;
  autovacuum_count: number;
}

// Uma linha por dia e tabela (UNIQUE snapshot_date + table_name): 90 dias de retenção.
const LIMITE_LINHAS = 400;

export function useBloatSnapshots(tabela: string | null, dias: number) {
  const query = useQuery<BloatSnapshotRow[]>({
    queryKey: ['bloat-snapshots', tabela, dias],
    enabled: !!tabela,
    queryFn: async () => {
      const desde = new Date();
      desde.setDate(desde.getDate() - dias);

      const { data, error } = await supabase
        .from('bloat_snapshots')
        .select(
          'id, snapshot_date, table_name, live_rows, dead_rows, dead_ratio_pct, total_size_bytes, total_size_pretty, last_autovacuum, last_vacuum, autovacuum_count'
        )
        .eq('table_name', tabela as string)
        .gte('snapshot_date', toISOLocal(desde))
        .order('snapshot_date', { ascending: true })
        .limit(LIMITE_LINHAS);
      if (error) throw error;
      return (data ?? []) as BloatSnapshotRow[];
    },
    staleTime: 5 * 60_000,
  });

  const serie = useMemo(() => query.data ?? [], [query.data]);

  const resumo = useMemo(() => {
    if (serie.length === 0) return null;
    const primeiro = serie[0];
    const ultimo = serie[serie.length - 1];
    return {
      pontos: serie.length,
      razaoInicial: Number(primeiro.dead_ratio_pct),
      razaoFinal: Number(ultimo.dead_ratio_pct),
      razaoMaxima: Math.max(...serie.map((s) => Number(s.dead_ratio_pct))),
      bytesInicial: Number(primeiro.total_size_bytes),
      bytesFinal: Number(ultimo.total_size_bytes),
    };
  }, [serie]);

  return {
    serie,
    resumo,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}
