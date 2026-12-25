import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { percentil as percentilCanonico } from '@/lib/observabilidade-banco';

// Hook para vw_saldos_contas
export function useSaldosContas(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'saldos-contas', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase.from('vw_saldos_contas').select('*');
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.dashboard,
  });
}

// Hook para vw_dre_mensal
export function useDREMensal(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'dre-mensal', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase.from('vw_dre_mensal').select('*').order('mes', { ascending: true });
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.financial,
  });
}

// Hook para vw_fluxo_caixa (projeção por título)
export function useFluxoCaixaView(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'fluxo-caixa', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase.from('vw_fluxo_caixa').select('*').order('dia', { ascending: true });
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.dashboard,
  });
}

// Hook para vw_fluxo_caixa_diario (movimentações reais)
export function useFluxoCaixaDiario(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'fluxo-caixa-diario', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase
        .from('vw_fluxo_caixa_diario')
        .select('*')
        .order('dia', { ascending: true });
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.dashboard,
  });
}

// Hook para vw_dso_aging (aging de recebíveis)
export function useDSOAging(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'dso-aging', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase.from('vw_dso_aging').select('*');
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data?.[0] || null;
    },
    staleTime: STALE_TIMES.financial,
  });
}

// Hook para vw_gastos_centro_custo
export function useGastosCentroCusto(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'gastos-centro-custo', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase
        .from('vw_gastos_centro_custo')
        .select('*')
        .order('total_gasto', { ascending: false });
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.financial,
  });
}

// Hook para vw_metricas_cobranca
export function useMetricasCobranca(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'metricas-cobranca', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase.from('vw_metricas_cobranca').select('*');
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.financial,
  });
}

// Hook para vw_transferencias_painel
export function useTransferenciasPainel(empresaId?: string) {
  return useQuery({
    queryKey: ['views', 'transferencias-painel', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase
        .from('vw_transferencias_painel' as never)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (empresaId) query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    staleTime: STALE_TIMES.financial,
  });
}

// Hook para vw_navegacao_7d (N-151: uso de cada rota e do Voltar nos
// últimos 7 dias; agregado no banco para não truncar a leitura crua em 1.000
// linhas). RLS: a view herda a policy de admin da tabela base.
export interface NavegacaoRota7d {
  url: string;
  visitas: number;
  permanencia_media_ms: number;
}

export interface NavegacaoVoltar7d {
  origem: string;
  metodo: string;
  voltas: number;
}

export function useNavegacao7d() {
  return useQuery({
    queryKey: ['views', 'navegacao-7d'],
    queryFn: async () => {
      const { data, error } = await supabase.from('vw_navegacao_7d' as never).select('*');
      if (error) throw error;
      return (data ?? []) as NavegacaoRota7d[];
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}

export function useNavegacaoVoltar7d() {
  return useQuery({
    queryKey: ['views', 'navegacao-voltar-7d'],
    queryFn: async () => {
      const { data, error } = await supabase.from('vw_navegacao_voltar_7d' as never).select('*');
      if (error) throw error;
      return (data ?? []) as NavegacaoVoltar7d[];
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}

// Hook para vw_frontend_performance_24h (Core Web Vitals agregados no banco)
export function useFrontendPerformance24h() {
  return useQuery({
    queryKey: ['views', 'frontend-performance-24h'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vw_frontend_performance_24h' as never)
        .select('*');
      if (error) throw error;
      return (data ?? []) as { metric_name: string; avg_value: number; count: number }[];
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}

<<<<<<< HEAD
export interface FunilTarefa7d {
=======
// Hook para vw_navegacao_7d (N-151: uso de cada rota e do Voltar nos
// últimos 7 dias; agregado no banco para não truncar a leitura crua em 1.000
// linhas). RLS: a view herda a policy de admin da tabela base.
export interface NavegacaoRota7d {
  url: string;
  visitas: number;
  permanencia_media_ms: number;
}

export interface NavegacaoVoltar7d {
  origem: string;
  metodo: string;
  voltas: number;
}

export function useNavegacao7d() {
  return useQuery({
    queryKey: ['views', 'navegacao-7d'],
    queryFn: async () => {
      const { data, error } = await supabase.from('vw_navegacao_7d' as never).select('*');
      if (error) throw error;
      return (data ?? []) as NavegacaoRota7d[];
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}

export function useNavegacaoVoltar7d() {
  return useQuery({
    queryKey: ['views', 'navegacao-voltar-7d'],
    queryFn: async () => {
      const { data, error } = await supabase.from('vw_navegacao_voltar_7d' as never).select('*');
      if (error) throw error;
      return (data ?? []) as NavegacaoVoltar7d[];
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}

export interface FunilTarefaResumo {
>>>>>>> 9a3c51761 (feat(telemetria): KPIs de navegacao por rota e Voltar (N-151/N-152))
  tarefa: string;
  iniciadas: number;
  concluidas: number;
  abandonadas: number;
  p50Ms: number | null;
  p75Ms: number | null;
  /** Concluidas / (iniciadas + abandonadas), em %. 0 sem eventos. */
  taxaConclusao: number;
}

export interface EventoFunilCru {
  rating: string | null;
  navigation_type: string | null;
  value: number | string | null;
}

/**
 * Percentil 0..1 da amostra. Interpola como o canônico de
 * `observabilidade-banco` e arredonda para inteiro no fim (a duração exibida
 * em ms não ganha nada com fração).
 */
export function percentil(amostra: number[], p: number): number | null {
  const valor = percentilCanonico(amostra, p * 100);
  return valor === null ? null : Math.round(valor);
}

// N-157: agrega os eventos de `task_funnel` em uma linha por tarefa.
export function resumirFunil(eventos: EventoFunilCru[]): FunilTarefa7d[] {
  const porTarefa = new Map<
    string,
    { iniciadas: number; concluidas: number; abandonadas: number; duracoes: number[] }
  >();
  for (const e of eventos) {
    if (!e.rating) continue;
    const alvo = porTarefa.get(e.rating) ?? {
      iniciadas: 0,
      concluidas: 0,
      abandonadas: 0,
      duracoes: [],
    };
    if (e.navigation_type === 'iniciar') alvo.iniciadas += 1;
    else if (e.navigation_type === 'concluir') {
      alvo.concluidas += 1;
      alvo.duracoes.push(Number(e.value ?? 0));
    } else if (e.navigation_type === 'abandonar') alvo.abandonadas += 1;
    porTarefa.set(e.rating, alvo);
  }
  return [...porTarefa.entries()]
    .map(([tarefa, a]) => ({
      tarefa,
      iniciadas: a.iniciadas,
      concluidas: a.concluidas,
      abandonadas: a.abandonadas,
      p50Ms: percentil(a.duracoes, 0.5),
      p75Ms: percentil(a.duracoes, 0.75),
      // Quem iniciou e nao concluiu nem abandonou (fechou a aba) conta como
      // nao concluido: o denominador e iniciadas + abandonadas.
      taxaConclusao:
        a.iniciadas + a.abandonadas > 0 ? (a.concluidas / (a.iniciadas + a.abandonadas)) * 100 : 0,
    }))
    .sort((a, b) => b.iniciadas - a.iniciadas);
}

// N-157: funil das tarefas-nucleo (lancar conta, conciliar, aprovar) em 7 dias.
export function useFunilTarefas7d() {
  return useQuery({
    queryKey: ['views', 'funil-tarefas-7d'],
    queryFn: async () => {
      const desde = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('frontend_performance_logs' as never)
        .select('rating, navigation_type, value')
        .eq('metric_name', 'task_funnel')
        .gte('created_at', desde)
        .limit(5000);
      if (error) throw error;
      return resumirFunil((data ?? []) as unknown as EventoFunilCru[]);
    },
    staleTime: STALE_TIMES.dashboard,
    refetchInterval: 60000,
  });
}
