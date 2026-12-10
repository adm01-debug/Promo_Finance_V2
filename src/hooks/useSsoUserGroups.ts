import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';

/** Linha de public.sso_user_groups (escrita só pela edge sso-callback). */
interface SsoUserGroupsRow {
  user_id: string;
  provider_id: string;
  groups: string[] | null;
  matched_group: string | null;
  matched_role: string | null;
  last_synced_at: string;
}

export interface SsoUserGroup extends Omit<SsoUserGroupsRow, 'groups'> {
  groups: string[];
  provider_nome: string;
  provider_tipo: string | null;
  /** E-mail do perfil; null quando o perfil não é visível para o admin. */
  user_email: string | null;
  user_nome: string | null;
}

export const SSO_USER_GROUPS_LIMIT = 1000;

/**
 * Grupos do IdP e papel concedido por usuário/provedor (somente leitura).
 * A policy de SELECT libera todas as linhas para o admin global; por isso só
 * entram linhas de provedores visíveis pela RLS de sso_providers (empresa
 * acessível) — o filtro por provider_id isola as empresas.
 */
export function useSsoUserGroups() {
  return useQuery({
    queryKey: ['sso-user-groups'],
    staleTime: 30_000,
    queryFn: async (): Promise<SsoUserGroup[]> => {
      const provs = await supabase.from('sso_providers').select('id, nome, tipo');
      if (provs.error) throw provs.error;
      const provMap = new Map((provs.data ?? []).map((p) => [p.id, p]));

      const grupos = await supabaseDyn
        .from('sso_user_groups')
        .select('user_id, provider_id, groups, matched_group, matched_role, last_synced_at')
        .order('last_synced_at', { ascending: false })
        .limit(SSO_USER_GROUPS_LIMIT);
      if (grupos.error) throw new Error(grupos.error.message);
      const linhas = ((grupos.data ?? []) as unknown as SsoUserGroupsRow[]).filter((g) =>
        provMap.has(g.provider_id)
      );

      const ids = [...new Set(linhas.map((g) => g.user_id))];
      const perfis = new Map<string, { email: string | null; nome: string | null }>();
      if (ids.length > 0) {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, email, full_name')
          .in('user_id', ids);
        if (error) throw error;
        (data ?? []).forEach((p) => {
          if (p.user_id) perfis.set(p.user_id, { email: p.email, nome: p.full_name });
        });
      }

      return linhas.map((g) => {
        const prov = provMap.get(g.provider_id);
        const perfil = perfis.get(g.user_id);
        return {
          ...g,
          groups: g.groups ?? [],
          provider_nome: prov?.nome ?? g.provider_id,
          provider_tipo: prov?.tipo ?? null,
          user_email: perfil?.email ?? null,
          user_nome: perfil?.nome ?? null,
        };
      });
    },
  });
}
