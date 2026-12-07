import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { endOfDay, parseISO, startOfDay } from 'date-fns';

import { supabase } from '@/integrations/supabase/client';

/**
 * Trilha `public.security_audit_logs` (somente leitura). SELECT é restrito a
 * admin global (`has_role(auth.uid(), 'admin')`); para os demais papéis o RLS
 * devolve 0 linhas sem erro. A tabela hoje está vazia e nenhum código grava
 * nela: a tela só reflete o que existir.
 */
export interface EventoSeguranca {
  id: string;
  event_type: string;
  user_id: string | null;
  user_email: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: unknown;
  severity: string | null;
  created_at: string | null;
}

export interface FiltrosEventosSeguranca {
  severity: string;
  eventType: string;
  /** yyyy-MM-dd (input type="date"); vazio = sem limite */
  de: string;
  ate: string;
  email: string;
  page: number;
  pageSize: number;
}

export const FILTRO_TODOS = 'all';
export const SEVERIDADES_CONHECIDAS = ['info', 'warning', 'error', 'critical'] as const;

const COLUNAS =
  'id, event_type, user_id, user_email, ip_address, user_agent, metadata, severity, created_at';
const LIMITE_TIPOS = 1000;

/** Escapa curingas do LIKE para a busca ser por texto literal. */
export function escaparLike(termo: string): string {
  return termo.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function useEventosSeguranca(filtros: FiltrosEventosSeguranca, enabled = true) {
  const query = useQuery({
    queryKey: ['eventos-seguranca', filtros],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const inicio = (filtros.page - 1) * filtros.pageSize;
      let q = supabase
        .from('security_audit_logs')
        .select(COLUNAS, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(inicio, inicio + filtros.pageSize - 1);
      if (filtros.severity !== FILTRO_TODOS) q = q.eq('severity', filtros.severity);
      if (filtros.eventType !== FILTRO_TODOS) q = q.eq('event_type', filtros.eventType);
      if (filtros.de) q = q.gte('created_at', startOfDay(parseISO(filtros.de)).toISOString());
      if (filtros.ate) q = q.lte('created_at', endOfDay(parseISO(filtros.ate)).toISOString());
      const termo = filtros.email.trim();
      if (termo) q = q.ilike('user_email', `%${escaparLike(termo)}%`);
      const { data, error, count } = await q;
      if (error) throw error;
      return { eventos: (data ?? []) as EventoSeguranca[], total: count ?? 0 };
    },
  });

  return {
    eventos: query.data?.eventos ?? [],
    total: query.data?.total ?? 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/** Tipos de evento já gravados (para o filtro), deduplicados no cliente. */
export function useTiposEventoSeguranca(enabled = true) {
  return useQuery({
    queryKey: ['eventos-seguranca-tipos'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('security_audit_logs')
        .select('event_type')
        .order('created_at', { ascending: false })
        .limit(LIMITE_TIPOS);
      if (error) throw error;
      return [...new Set((data ?? []).map((r) => r.event_type))].sort();
    },
  });
}
