import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';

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
  path: string;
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
      const [rotas, voltas] = await Promise.all([
        supabase.from('vw_navegacao_7d' as never).select('*'),
        supabase.from('vw_navegacao_voltar_7d' as never).select('*'),
      ]);
      if (rotas.error) throw rotas.error;
      if (voltas.error) throw voltas.error;
      return {
        rotas: (rotas.data ?? []) as NavegacaoRota7d[],
        voltas: (voltas.data ?? []) as NavegacaoVoltar7d[],
      };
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
