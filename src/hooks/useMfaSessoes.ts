import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { SessaoMfa } from '@/lib/passkeys/regras';

/** Histórico de verificações em dois fatores da conta (`mfa_sessions`, RLS por usuário). */
export const mfaSessoesQueryKey = (userId: string | undefined) => ['mfa-sessoes', userId] as const;

export function useMfaSessoes() {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery({
    queryKey: mfaSessoesQueryKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<SessaoMfa[]> => {
      const { data, error } = await supabase
        .from('mfa_sessions')
        .select(
          'id, factor_id, verified, verified_at, expires_at, ip_address, user_agent, created_at'
        )
        .eq('user_id', userId as string)
        .order('verified_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []).map((s) => ({
        ...s,
        ip_address: typeof s.ip_address === 'string' ? s.ip_address : null,
      }));
    },
  });
}
