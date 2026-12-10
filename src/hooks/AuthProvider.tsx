import { useState, useEffect, useRef, type ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { getCurrentEmpresaId } from '@/hooks/useUserEmpresas';
import { broadcastSsoSlo, subscribeSsoSlo } from '@/lib/sso-sync';
import { runAuthCleanup } from '@/lib/auth-cleanup';
import { setSloFailure } from '@/lib/sso-slo-state';
import { urlLogoutSsoSegura } from '@/lib/sso-logout-url';
import {
  AuthContext,
  type AppRole,
  type RawAppRole,
  type AuthContextType,
  type Profile,
} from './useAuth';
import { papelEfetivo } from '@/lib/papel-efetivo';

const ROLE_PRIORITY: Record<AppRole, number> = {
  admin: 4,
  financeiro: 3,
  operacional: 2,
  visualizador: 1,
};

const ROLE_ALIASES: Partial<Record<RawAppRole, AppRole>> = {
  admin: 'admin',
  manager: 'financeiro',
  financeiro: 'financeiro',
  contador: 'financeiro',
  operator: 'operacional',
  operacional: 'operacional',
  viewer: 'visualizador',
  visualizador: 'visualizador',
};

export function normalizeRole(role: RawAppRole | string | null): AppRole | null {
  if (!role) return null;
  return ROLE_ALIASES[role as RawAppRole] ?? null;
}

function pickHighestRole(rows: Array<{ role: RawAppRole | string | null }> | null): AppRole | null {
  if (!rows || rows.length === 0) return null;
  let best: AppRole | null = null;
  for (const row of rows) {
    const r = normalizeRole(row.role);
    if (!r) continue;
    if (!best || ROLE_PRIORITY[r] > ROLE_PRIORITY[best]) best = r;
  }
  return best;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [roleAtual, setRoleAtual] = useState<AppRole | null>(null);
  const [currentEmpresaId, setCurrentEmpresaIdState] = useState<string | null>(
    getCurrentEmpresaId()
  );
  const [isLoading, setIsLoading] = useState(true);
  const [carregandoPapel, setCarregandoPapel] = useState(false);
  const [carregandoPapelEmpresa, setCarregandoPapelEmpresa] = useState(false);
  // Descarta resposta de papel de uma empresa/troca anterior: sem isso, trocar
  // de empresa rápido deixava o papel da empresa antiga valendo.
  const requisicaoPapel = useRef(0);
  // Contador próprio do papel por empresa: a troca de empresa descarta só a
  // resposta de `user_empresas` anterior, sem perder o papel global em voo.
  const requisicaoEmpresa = useRef(0);
  // Última troca de empresa: só ela desliga o "carregando" da troca, mesmo que
  // uma recarga de sessão posterior tenha descartado a resposta dela.
  const ultimaTroca = useRef(0);
  // Empresa cujo papel já foi pedido: o evento de troca chega também quando a
  // empresa não muda (seleção automática a cada montagem do layout) e, sem
  // este filtro, zerar o papel desmontava o layout em loop.
  const empresaDoPapel = useRef<string | null>(null);
  // Usuário vigente fora do closure de render: o listener de troca de empresa
  // não pode depender da identidade de `user`. Entre o commit que grava o
  // usuário e o flush do efeito que re-registra o listener há uma janela de um
  // macrotask; um `current-empresa-changed` nela caía no handler antigo
  // (`user === null`), que trocava `currentEmpresaId` e descartava a troca —
  // deixando o papel da empresa anterior valendo na nova (E-032).
  const usuarioRef = useRef<User | null>(null);

  /**
   * Busca perfil + papéis e devolve `true` quando a gravação ainda é a atual.
   * Quem chama usa o retorno para saber se já pode encerrar o "carregando".
   */
  const fetchProfile = async (userId: string, token: number) => {
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) {
        logger.error('[useAuth] Error fetching profile:', profileError);
      } else if (profileData) {
        setProfile({
          id: profileData.id,
          email: profileData.email ?? '',
          full_name: profileData.full_name,
          avatar_url: profileData.avatar_url,
        });
      }

      // user_roles can legitimately have multiple rows per user (legacy
      // multi-empresa setups), so .maybeSingle() throws PGRST116. Fetch all
      // rows and pick the highest-privilege role as the global fallback.
      const { data: roleRows, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (roleError) {
        logger.error('[useAuth] Error fetching role:', roleError);
      } else if (token === requisicaoPapel.current) {
        setRole(pickHighestRole(roleRows));
      }
    } catch (err) {
      logger.warn('[useAuth] fetchProfile falhou', err);
    }
  };

  const fetchRoleForEmpresa = async (userId: string, empresaId: string | null, token?: number) => {
    const atual = token ?? requisicaoEmpresa.current;
    empresaDoPapel.current = empresaId;
    if (!empresaId) {
      if (atual === requisicaoEmpresa.current) setRoleAtual(null);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('user_empresas')
        .select('role')
        .eq('user_id', userId)
        .eq('empresa_id', empresaId)
        .eq('ativo', true);
      if (atual !== requisicaoEmpresa.current) return;
      if (error) {
        logger.error('[useAuth] Error fetching role per empresa:', error);
        setRoleAtual(null);
        return;
      }
      setRoleAtual(pickHighestRole(data as Array<{ role: string | null }> | null));
    } catch (err) {
      logger.warn('[useAuth] fetchRoleForEmpresa falhou', err);
      if (atual === requisicaoEmpresa.current) setRoleAtual(null);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      const token = ++requisicaoPapel.current;
      await fetchProfile(user.id, token);
      await fetchRoleForEmpresa(user.id, currentEmpresaId, ++requisicaoEmpresa.current);
    }
  };

  useEffect(() => {
    let mounted = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const safeTimeout = (fn: () => void) => {
      const t = setTimeout(() => {
        timers.delete(t);
        if (mounted) fn();
      }, 0);
      timers.add(t);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setSession(session);
      usuarioRef.current = session?.user ?? null;
      setUser(session?.user ?? null);

      if (session?.user) {
        const token = ++requisicaoPapel.current;
        const tokenEmpresa = ++requisicaoEmpresa.current;
        setCarregandoPapel(true);
        safeTimeout(async () => {
          const empresaId = getCurrentEmpresaId();
          try {
            await Promise.all([
              fetchProfile(session.user.id, token),
              fetchRoleForEmpresa(session.user.id, empresaId, tokenEmpresa),
            ]);
          } finally {
            if (mounted && token === requisicaoPapel.current) setCarregandoPapel(false);
          }
        });

        if (event === 'SIGNED_IN') {
          const provider = (session.user.app_metadata as Record<string, unknown> | undefined)
            ?.provider as string | undefined;
          const ssoProviderId = (session.user.user_metadata as Record<string, unknown> | undefined)
            ?.sso_provider_id as string | undefined;
          const isSaml = provider === 'sso:saml' || provider?.startsWith('sso');
          if (isSaml && ssoProviderId) {
            safeTimeout(() => {
              supabase.functions
                .invoke('sso-callback', {
                  body: { kind: 'saml-finalize', provider_id: ssoProviderId },
                })
                .catch((err) => logger.warn('[useAuth] saml-finalize falhou', err));
            });
          }
        }
      } else {
        setProfile(null);
        setRole(null);
        setRoleAtual(null);
      }

      setIsLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setSession(session);
      usuarioRef.current = session?.user ?? null;
      setUser(session?.user ?? null);

      if (session?.user) {
        const token = ++requisicaoPapel.current;
        const tokenEmpresa = ++requisicaoEmpresa.current;
        setCarregandoPapel(true);
        Promise.all([
          fetchProfile(session.user.id, token),
          fetchRoleForEmpresa(session.user.id, getCurrentEmpresaId(), tokenEmpresa),
        ]).finally(() => {
          if (mounted && token === requisicaoPapel.current) setCarregandoPapel(false);
        });
      }

      setIsLoading(false);
    });

    return () => {
      mounted = false;
      for (const t of timers) clearTimeout(t);
      subscription.unsubscribe();
    };
    // fetchProfile / fetchRoleForEmpresa are stable closures over setters
    // that are themselves stable; intentionally empty deps.
  }, []);

  // Sincroniza com mudanças de empresa disparadas pelo EmpresaSwitcher / EmpresaGuard
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      const next = typeof detail === 'string' ? detail : getCurrentEmpresaId();
      setCurrentEmpresaIdState(next);
      const usuario = usuarioRef.current;
      if (!usuario || next === empresaDoPapel.current) return;
      // E-032: o papel da empresa anterior não vale na nova enquanto a resposta
      // não chega, e só a troca mais recente grava (A→B→C não deixa B em C).
      const token = ++requisicaoEmpresa.current;
      const troca = ++ultimaTroca.current;
      setRoleAtual(null);
      setCarregandoPapelEmpresa(true);
      fetchRoleForEmpresa(usuario.id, next, token).finally(() => {
        if (troca === ultimaTroca.current) setCarregandoPapelEmpresa(false);
      });
    };
    window.addEventListener('current-empresa-changed', handler);
    return () => window.removeEventListener('current-empresa-changed', handler);
    // Sem `user` nas deps: o handler lê o usuário do ref, então o listener fica
    // registrado desde a montagem e nenhuma troca cai num handler obsoleto.
  }, []);

  // Sincroniza SSO Single Logout entre abas: ao receber broadcast, faz signOut local + cleanup + redirect duro.
  useEffect(() => {
    const unsubscribe = subscribeSsoSlo((msg) => {
      const dedupKey = String(msg.ts);
      if (sessionStorage.getItem('sso-slo-toast-shown') === dedupKey) return;
      sessionStorage.setItem('sso-slo-toast-shown', dedupKey);
      toast.info(`Sessão SSO encerrada em outra aba (${msg.providerNome})`, { id: 'sso-slo' });
      (async () => {
        try {
          await supabase.auth.signOut({ scope: 'local' });
        } catch {
          /* noop */
        }
        await runAuthCleanup(queryClient);
        window.location.replace('/auth?slo=ok&from=tab-sync');
      })();
    });
    return unsubscribe;
  }, [queryClient]);
  const signOut = async () => {
    const ssoProviderId = (user?.user_metadata as Record<string, unknown> | undefined)
      ?.sso_provider_id as string | undefined;
    let ssoLogoutUrl: string | null = null;
    let providerNome = 'SSO';
    let providerLogoutFailed = false;
    let providerErrorMessage: string | null = null;
    let localCleanupFailed = false;
    let localErrorMessage: string | null = null;

    if (ssoProviderId) {
      try {
        const { data, error } = await supabase.functions.invoke('sso-logout', {
          body: { provider_id: ssoProviderId, return_origin: window.location.origin },
        });
        if (error) {
          providerLogoutFailed = true;
          providerErrorMessage = error.message ?? 'Erro ao chamar sso-logout';
        } else {
          // E-010: só segue URL https (e do host do IdP quando a edge envia idp_host); senão /auth.
          ssoLogoutUrl = urlLogoutSsoSegura(data?.logout_url, data?.idp_host);
          if (data?.logout_url && !ssoLogoutUrl) {
            logger.warn('[useAuth] logout_url do SSO recusada (esquema/host fora do IdP)');
          }
          if (data?.provider_nome) providerNome = data.provider_nome as string;
        }
      } catch (e) {
        providerLogoutFailed = true;
        providerErrorMessage =
          e instanceof Error ? e.message : 'Falha de rede ao contatar sso-logout';
        logger.warn('[useAuth] SSO logout falhou — seguindo com logout local', e);
      }

      // Sincroniza outras abas: cada uma fará signOut local + redirect para /auth.
      try {
        const ts = broadcastSsoSlo(providerNome);
        // Marca esta aba para que ela não reaja ao próprio broadcast.
        sessionStorage.setItem('sso-slo-toast-shown', String(ts));
      } catch {
        /* noop */
      }
      toast.loading(`Encerrando sessão SSO via ${providerNome}…`, { id: 'sso-slo' });
    }

    // Best-effort: marca a sessão atual como revogada no banco antes do signOut.
    if (user) {
      try {
        // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
        await (
          supabase.from('user_sessions') as unknown as {
            update: (v: Record<string, unknown>) => {
              eq: (
                c: string,
                v: unknown
              ) => {
                eq: (
                  c: string,
                  v: unknown
                ) => {
                  eq: (c: string, v: unknown) => Promise<unknown>;
                };
              };
            };
          }
        )
          .update({ revoked: true, revoked_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .eq('is_current', true)
          .eq('revoked', false);
      } catch (e) {
        logger.warn('[useAuth] Falha ao revogar user_session — seguindo', e);
      }
    }

    try {
      await supabase.auth.signOut();
    } catch (e) {
      localCleanupFailed = true;
      localErrorMessage = e instanceof Error ? e.message : 'supabase.auth.signOut falhou';
      logger.warn('[useAuth] supabase.auth.signOut falhou — seguindo com cleanup local', e);
    }

    // Revogação local reforçada: storages, cookies, caches do SW, IndexedDB e cache do React Query.
    try {
      await runAuthCleanup(queryClient);
    } catch (e) {
      localCleanupFailed = true;
      localErrorMessage = e instanceof Error ? e.message : 'runAuthCleanup falhou';
      logger.error('[useAuth] runAuthCleanup falhou', e);
    }

    // Persiste o motivo da falha (se houver) para o banner em /auth exibir.
    if (providerLogoutFailed || localCleanupFailed) {
      setSloFailure({
        reason: localCleanupFailed
          ? 'local_cleanup_failed'
          : providerLogoutFailed
            ? 'provider_logout_failed'
            : 'unknown',
        providerNome: ssoProviderId ? providerNome : null,
        providerId: ssoProviderId ?? null,
        message: localErrorMessage ?? providerErrorMessage,
        providerLogoutFailed,
        localCleanupFailed,
      });
      // Redirect com flag de falha para o /auth montar o banner imediatamente.
      window.location.replace('/auth?slo=fail');
      return;
    }

    // Redirect duro com `replace` para descartar history e bundle React em memória.
    window.location.replace(ssoLogoutUrl ?? '/auth');
  };

  const effectiveRole: AppRole | null = papelEfetivo(role, roleAtual, currentEmpresaId);

  const hasRole = (roles: AppRole[]) => {
    // Mesma composição do `effectiveRole`: com empresa ativa, só o vínculo dela.
    if (!effectiveRole) return false;
    return roles.includes(effectiveRole);
  };

  const value: AuthContextType = {
    user,
    session,
    profile,
    role,
    roleAtual,
    currentEmpresaId,
    isLoading,
    isRoleLoading: isLoading || carregandoPapel || carregandoPapelEmpresa,
    isAdmin: effectiveRole === 'admin',
    isAdminGlobal: role === 'admin',
    isFinanceiro: effectiveRole === 'financeiro' || effectiveRole === 'admin',
    isOperacional:
      effectiveRole === 'operacional' ||
      effectiveRole === 'financeiro' ||
      effectiveRole === 'admin',
    hasRole,
    signOut,
    refreshProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
