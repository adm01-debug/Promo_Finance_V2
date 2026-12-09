import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { exigirEmpresa } from '@/lib/escopoEmpresa';

export function useExtratoBancario(contaBancariaId?: string) {
  return useQuery({
    queryKey: ['extrato-bancario', contaBancariaId],
    queryFn: async () => {
      let query = supabase
        .from('extrato_bancario')
        .select('*')
        .order('data', { ascending: false })
        .limit(500);
      if (contaBancariaId) query = query.eq('conta_bancaria_id', contaBancariaId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });
}

export function useConciliacoes(empresaId?: string | null) {
  return useQuery({
    queryKey: ['conciliacoes', empresaId],
    // E-051: sem empresa, nenhuma requisição (a RLS misturaria as empresas).
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conciliacoes')
        .select('*')
        .eq('empresa_id', exigirEmpresa(empresaId))
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.financial,
  });
}

// WEBHOOKS LOG (Asaas)
export function useWebhooksLog(source?: string) {
  return useQuery({
    queryKey: ['webhooks-log', source ?? null],
    queryFn: async () => {
      let q = supabase.from('webhooks_log').select('*');
      if (source) q = q.eq('source', source);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    },
  });
}

// VIEW vw_webhooks_recentes
export function useWebhooksRecentes() {
  return useQuery({
    queryKey: ['views', 'webhooks-recentes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('vw_webhooks_recentes').select('*');
      if (error) throw error;
      return data || [];
    },
    staleTime: STALE_TIMES.realtime,
  });
}

// HISTÓRICO ANÁLISES PREDITIVAS
export function useHistoricoAnalisesPreditivas() {
  return useQuery({
    queryKey: ['historico-analises-preditivas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historico_analises_preditivas')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
  });
}
