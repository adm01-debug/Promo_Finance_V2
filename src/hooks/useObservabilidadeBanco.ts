import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import type {
  FuncaoRpcPermitida,
  LinhaComparacaoBaseline,
  MetricaRpc,
} from '@/lib/observabilidade-banco';

/**
 * Dados do painel de observabilidade do banco (somente admin).
 *
 * Leitura direta (policy de SELECT para admin): `rpc_observability_metrics` e
 * `indices_uso_excecoes`. Tudo que exige service role (capturar baseline, rodar
 * RPC, gate de índices, registrar exceção) passa pela Edge Function
 * `observabilidade-banco`, que revalida o papel admin no servidor. A comparação
 * com o estado atual usa `compare_pg_stat_baseline` direto, porque ela se
 * autoriza por `auth.uid()`.
 *
 * Essas tabelas são do banco inteiro, não de uma empresa: não há `empresa_id`.
 */

export const OBS_BANCO_KEY = ['obs-banco'] as const;

/** Teto de linhas do PostgREST; acima disso a janela mostrada é parcial. */
export const LIMITE_METRICAS_RPC = 1000;

async function invocar<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('observabilidade-banco', {
    body: corpo,
  });
  if (error) {
    let mensagem = error.message;
    const contexto = (error as { context?: unknown }).context;
    if (contexto instanceof Response) {
      try {
        const corpoErro = (await contexto.clone().json()) as { message?: string };
        if (corpoErro.message) mensagem = corpoErro.message;
      } catch {
        // corpo sem JSON: fica a mensagem genérica do cliente
      }
    }
    throw new Error(mensagem);
  }
  return data as T;
}

function mensagemDe(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

// --- Baseline do pg_stat_statements ----------------------------------------

export interface BaselinePgss {
  label: string;
  captured_at: string;
  linhas: number;
}

export function useBaselinesPgss() {
  return useQuery<BaselinePgss[]>({
    queryKey: [...OBS_BANCO_KEY, 'baselines'],
    queryFn: async () => {
      const r = await invocar<{ baselines: BaselinePgss[] }>({ acao: 'listar_baselines' });
      return r.baselines;
    },
  });
}

export function useCapturarBaseline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (label: string) =>
      invocar<{ label: string; captured_at: string | null; captured_rows: number }>({
        acao: 'capturar_baseline',
        label,
      }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: [...OBS_BANCO_KEY, 'baselines'] });
      toast.success(`Baseline "${r.label}" capturada`, {
        description: `${r.captured_rows.toLocaleString('pt-BR')} consultas registradas.`,
      });
    },
    onError: (err) => {
      toast.error('Não foi possível capturar a baseline', { description: mensagemDe(err) });
    },
  });
}

/** Compara uma baseline com o estado atual do pg_stat_statements. */
export function useCompararBaseline() {
  return useMutation<LinhaComparacaoBaseline[], Error, string>({
    mutationFn: async (label) => {
      const { data, error } = await supabase.rpc('compare_pg_stat_baseline', { p_label: label });
      if (error) throw new Error(error.message);
      return (data ?? []) as LinhaComparacaoBaseline[];
    },
    onError: (err) => {
      toast.error('Não foi possível comparar com a baseline', { description: err.message });
    },
  });
}

// --- Métricas de RPC --------------------------------------------------------

export function useMetricasRpc(janelaHoras: number) {
  return useQuery<{ metricas: MetricaRpc[]; truncado: boolean }>({
    queryKey: [...OBS_BANCO_KEY, 'rpc-metricas', janelaHoras],
    queryFn: async () => {
      const desde = new Date(Date.now() - janelaHoras * 3_600_000).toISOString();
      const { data, error } = await supabase
        .from('rpc_observability_metrics')
        .select('function_name, duration_ms, success, error_sqlstate, error_message, called_at')
        .gte('called_at', desde)
        .order('called_at', { ascending: false })
        .limit(LIMITE_METRICAS_RPC);
      if (error) throw error;
      const metricas = (data ?? []).map((m) => ({ ...m, duration_ms: Number(m.duration_ms) }));
      return { metricas, truncado: metricas.length >= LIMITE_METRICAS_RPC };
    },
  });
}

export function useExecutarRpc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (funcao: FuncaoRpcPermitida) =>
      invocar<{ funcao: string; executada: boolean }>({ acao: 'executar_rpc', funcao }),
    onSuccess: (r) => {
      toast.success(`${r.funcao} executada`);
    },
    onError: (err) => {
      toast.error('A execução falhou', { description: mensagemDe(err) });
    },
    // sucesso e falha gravam em rpc_observability_metrics: recarrega a tabela
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [...OBS_BANCO_KEY, 'rpc-metricas'] });
      void qc.invalidateQueries({ queryKey: [...OBS_BANCO_KEY, 'baselines'] });
    },
  });
}

// --- Exceções de índices não utilizados ------------------------------------

export interface ExcecaoIndice {
  id: string;
  index_name: string;
  motivo: string;
  justificativa: string;
  created_at: string;
}

export interface IndiceOcioso {
  tabela: string;
  indice: string;
  dias_observados: number;
  tamanho_kb: number;
}

export function useExcecoesIndices() {
  return useQuery<ExcecaoIndice[]>({
    queryKey: [...OBS_BANCO_KEY, 'excecoes-indices'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('indices_uso_excecoes')
        .select('id, index_name, motivo, justificativa, created_at')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Resultado do gate #34: índices sem uso na janela, já descontadas as exceções. */
export function useGateIndices(minDias: number) {
  return useQuery<IndiceOcioso[]>({
    queryKey: [...OBS_BANCO_KEY, 'gate-indices', minDias],
    queryFn: async () => {
      const r = await invocar<{ indices: IndiceOcioso[] }>({
        acao: 'gate_indices',
        min_dias: minDias,
      });
      return r.indices;
    },
  });
}

export function useRegistrarExcecaoIndice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entrada: { index_name: string; motivo: string; justificativa: string }) =>
      invocar<{ index_name: string }>({ acao: 'registrar_excecao', ...entrada }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: [...OBS_BANCO_KEY, 'excecoes-indices'] });
      void qc.invalidateQueries({ queryKey: [...OBS_BANCO_KEY, 'gate-indices'] });
      toast.success(`Exceção registrada para ${r.index_name}`);
    },
    onError: (err) => {
      toast.error('Não foi possível registrar a exceção', { description: mensagemDe(err) });
    },
  });
}
