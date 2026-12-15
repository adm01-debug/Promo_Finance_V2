import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Último retrato do uso dos índices do banco (`public.index_usage_snapshots`,
 * capturado todo dia pelo cron `snapshot-table-bloat-daily`).
 *
 * Por que existe: são 69 mil linhas e 88 capturas acumuladas que nunca
 * apareceram em tela — índice nunca usado ocupa disco e atrasa toda escrita na
 * tabela, e só dava para saber disso rodando SQL à mão
 * (`scripts/integrity/13_unused_indexes.sql`). Leitura só de admin, pela policy
 * "Somente admins leem snapshots de índices".
 */
export interface IndexUsageRow {
  id: string;
  schema_name: string;
  table_name: string;
  index_name: string;
  idx_scan: number;
  index_size_bytes: number | null;
  size_bytes: number | null;
  is_unique: boolean | null;
  is_primary: boolean | null;
  captured_at: string;
}

const LIMITE_LINHAS = 2000;

export function tamanhoIndice(linha: IndexUsageRow): number {
  return Number(linha.index_size_bytes ?? linha.size_bytes ?? 0);
}

export function formatarBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const unidades = ['B', 'kB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), unidades.length - 1);
  const valor = bytes / 1024 ** i;
  return `${valor >= 10 || i === 0 ? Math.round(valor) : valor.toFixed(1)} ${unidades[i]}`;
}

export function useIndexUsage() {
  const query = useQuery<{ capturadoEm: string | null; linhas: IndexUsageRow[] }>({
    queryKey: ['index-usage-snapshots'],
    queryFn: async () => {
      const { data: ultima, error: erroUltima } = await supabase
        .from('index_usage_snapshots')
        .select('captured_at')
        .order('captured_at', { ascending: false })
        .limit(1);
      if (erroUltima) throw erroUltima;

      const capturadoEm = ultima?.[0]?.captured_at ?? null;
      if (!capturadoEm) return { capturadoEm: null, linhas: [] };

      const { data, error } = await supabase
        .from('index_usage_snapshots')
        .select(
          'id, schema_name, table_name, index_name, idx_scan, index_size_bytes, size_bytes, is_unique, is_primary, captured_at'
        )
        .eq('captured_at', capturadoEm)
        .order('idx_scan', { ascending: true })
        .limit(LIMITE_LINHAS);
      if (error) throw error;

      return { capturadoEm, linhas: (data ?? []) as IndexUsageRow[] };
    },
    staleTime: 5 * 60_000,
  });

  const resumo = useMemo(() => {
    const linhas = query.data?.linhas ?? [];
    const nuncaUsados = linhas.filter(
      (l) => Number(l.idx_scan ?? 0) === 0 && !l.is_primary && !l.is_unique
    );
    const bytesPresos = nuncaUsados.reduce((acc, l) => acc + tamanhoIndice(l), 0);
    const maisUsados = [...linhas]
      .sort((a, b) => Number(b.idx_scan ?? 0) - Number(a.idx_scan ?? 0))
      .slice(0, 8);

    return {
      total: linhas.length,
      nuncaUsados: [...nuncaUsados].sort((a, b) => tamanhoIndice(b) - tamanhoIndice(a)),
      bytesPresos,
      maisUsados,
    };
  }, [query.data]);

  const linhas = query.data?.linhas ?? [];

  return {
    capturadoEm: query.data?.capturadoEm ?? null,
    linhas,
    resumo,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
    truncado: linhas.length >= LIMITE_LINHAS,
  };
}
