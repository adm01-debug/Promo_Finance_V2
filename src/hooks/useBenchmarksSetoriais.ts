import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { logger } from '@/lib/logger';
import {
  COLUNAS_BENCHMARK,
  INDICADOR_PADRAO,
  normalizarBenchmark,
  type BenchmarkInput,
  type BenchmarkSetorial,
} from '@/lib/tributario/benchmarks/benchmark-setorial';

/**
 * CRUD do catálogo global `public.benchmarks_setoriais`.
 *
 * RLS: SELECT para qualquer autenticado; ALL só para `has_role(uid, 'admin')`.
 * Escrita barrada por RLS volta com `error = null` e zero linhas, por isso toda
 * escrita pede `.select('id')` e falha se nada foi afetado.
 */
function exigirLinhaAfetada(data: Array<{ id: string }> | null, acao: string): void {
  if (!data?.length) {
    throw new Error(`Sem permissão para ${acao}: nenhum registro foi alterado.`);
  }
}

/** Traduz violações de constraint do Postgres em mensagem de negócio. */
export function mensagemErroBenchmark(error: { code?: string; message: string }): string {
  if (error.code === '23505') {
    return 'Já existe um benchmark para este CNAE, regime e início de vigência.';
  }
  if (error.code === '23514') {
    return 'Os valores violam uma regra do catálogo (percentuais de 0 a 100, P25 <= P75, vigência válida).';
  }
  return error.message;
}

function aoFalhar(acao: string) {
  return (error: Error) => {
    logger.error(`Erro ao ${acao} benchmark setorial:`, error);
    toast.error(error.message || `Erro ao ${acao} o benchmark setorial`);
  };
}

export function useBenchmarksSetoriais() {
  return useQuery<BenchmarkSetorial[]>({
    queryKey: queryKeys.benchmarksSetoriais.list(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('benchmarks_setoriais')
        .select(COLUNAS_BENCHMARK)
        .order('cnae_prefix', { ascending: true })
        .order('regime', { ascending: true })
        .order('vigencia_inicio', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((linha) => normalizarBenchmark(linha));
    },
    staleTime: STALE_TIMES.config,
  });
}

function useInvalidar() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.benchmarksSetoriais.all() });
}

export function useCriarBenchmarkSetorial() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (input: BenchmarkInput) => {
      const { data, error } = await supabase
        .from('benchmarks_setoriais')
        .insert([{ ...input, indicador: INDICADOR_PADRAO }])
        .select('id');
      if (error) throw new Error(mensagemErroBenchmark(error));
      exigirLinhaAfetada(data, 'criar o benchmark');
    },
    onSuccess: () => {
      void invalidar();
      toast.success('Benchmark setorial criado');
    },
    onError: aoFalhar('criar'),
  });
}

export function useAtualizarBenchmarkSetorial() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<BenchmarkInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('benchmarks_setoriais')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('id');
      if (error) throw new Error(mensagemErroBenchmark(error));
      exigirLinhaAfetada(data, 'alterar o benchmark');
    },
    onSuccess: () => {
      void invalidar();
      toast.success('Benchmark setorial atualizado');
    },
    onError: aoFalhar('atualizar'),
  });
}

export function useExcluirBenchmarkSetorial() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('benchmarks_setoriais')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw new Error(mensagemErroBenchmark(error));
      exigirLinhaAfetada(data, 'excluir o benchmark');
    },
    onSuccess: () => {
      void invalidar();
      toast.success('Benchmark setorial excluído');
    },
    onError: aoFalhar('excluir'),
  });
}
