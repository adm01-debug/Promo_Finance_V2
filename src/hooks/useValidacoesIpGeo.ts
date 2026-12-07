import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * Validações de IP/país do login (`public.auth_logs`), gravadas pela edge
 * function `validate-ip-geo`. Leitura só de admin ("Admins can view all auth
 * logs"). A tabela tem ~8 mil linhas (retenção de 90 dias), então a tela lê a
 * amostra mais recente e conta o resto com `head: true`, sem esbarrar no teto
 * de linhas do PostgREST. Os eventos são pré-login: `user_id` é sempre nulo.
 */
export interface ValidacaoIpGeo {
  id: string;
  event_type: string;
  ip: string;
  success: boolean | null;
  failure_reason: string | null;
  pais: string | null;
  fonte: string | null;
  created_at: string | null;
}

export const AMOSTRA = 500;

function desde(horas: number): string {
  return new Date(Date.now() - horas * 60 * 60 * 1000).toISOString();
}

function lerTexto(meta: unknown, chave: string): string | null {
  if (meta && typeof meta === 'object' && chave in meta) {
    const v = (meta as Record<string, unknown>)[chave];
    return typeof v === 'string' && v ? v : null;
  }
  return null;
}

export function useValidacoesIpGeo() {
  const query = useQuery({
    queryKey: ['validacoes-ip-geo', AMOSTRA],
    queryFn: async () => {
      const [recentes, ult24h, bloqueios] = await Promise.all([
        supabase
          .from('auth_logs')
          .select('id, event_type, ip_address, success, failure_reason, metadata, created_at')
          .order('created_at', { ascending: false })
          .limit(AMOSTRA),
        supabase
          .from('auth_logs')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', desde(24)),
        supabase
          .from('auth_logs')
          .select('id', { count: 'exact', head: true })
          .eq('event_type', 'ip_geo_validation_denied'),
      ]);
      if (recentes.error) throw recentes.error;
      if (ult24h.error) throw ult24h.error;
      if (bloqueios.error) throw bloqueios.error;

      const eventos: ValidacaoIpGeo[] = (recentes.data ?? []).map((l) => ({
        id: l.id,
        event_type: l.event_type,
        ip: String(l.ip_address ?? '').replace(/\/(32|128)$/, ''),
        success: l.success,
        failure_reason: l.failure_reason,
        pais: lerTexto(l.metadata, 'country'),
        fonte: lerTexto(l.metadata, 'source'),
        created_at: l.created_at,
      }));
      return {
        eventos,
        total24h: ult24h.count ?? 0,
        totalBloqueios: bloqueios.count ?? 0,
      };
    },
    staleTime: 60_000,
  });

  return {
    eventos: query.data?.eventos ?? [],
    total24h: query.data?.total24h ?? 0,
    totalBloqueios: query.data?.totalBloqueios ?? 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
