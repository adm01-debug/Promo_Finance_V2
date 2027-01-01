import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';

interface UserSession {
  id: string;
  user_id: string;
  device_info: string | null;
  ip_address: string | null;
  user_agent: string | null;
  last_active: string;
  created_at: string;
  is_current: boolean;
  revoked: boolean;
  revoked_at: string | null;
}

export function useSessions() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  /**
   * E-056: antes a consulta falhava em silêncio e a lista ficava vazia — a tela
   * dizia "nenhuma sessão ativa encontrada" para quem tinha outros logins
   * abertos. Numa tela de segurança, afirmar que não há sessão é pior que
   * admitir que não foi possível carregar.
   */
  const [erro, setErro] = useState<string | null>(null);

  const parseUserAgent = (ua: string | null): string => {
    if (!ua) return 'Dispositivo desconhecido';

    const patterns = [
      { regex: /Windows NT 10/i, name: 'Windows 10' },
      { regex: /Windows NT 6.3/i, name: 'Windows 8.1' },
      { regex: /Windows NT 6.2/i, name: 'Windows 8' },
      { regex: /Mac OS X/i, name: 'macOS' },
      { regex: /Linux/i, name: 'Linux' },
      { regex: /Android/i, name: 'Android' },
      { regex: /iPhone|iPad/i, name: 'iOS' },
    ];

    const browsers = [
      { regex: /Chrome\/(\d+)/i, name: 'Chrome' },
      { regex: /Firefox\/(\d+)/i, name: 'Firefox' },
      { regex: /Safari\/(\d+)/i, name: 'Safari' },
      { regex: /Edge\/(\d+)/i, name: 'Edge' },
    ];

    let os = 'SO Desconhecido';
    let browser = 'Navegador Desconhecido';

    for (const pattern of patterns) {
      if (pattern.regex.test(ua)) {
        os = pattern.name;
        break;
      }
    }

    for (const b of browsers) {
      const match = ua.match(b.regex);
      if (match) {
        browser = `${b.name} ${match[1] || ''}`.trim();
        break;
      }
    }

    return `${browser} em ${os}`;
  };

  const fetchSessions = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('revoked', false)
        .order('last_active', { ascending: false });

      if (error) {
        logger.error('[useSessions] Erro ao buscar sessões:', error);
        setErro('Não foi possível carregar as sessões ativas desta conta.');
        return;
      }

      // ip_address vem como `unknown` do Postgrest (tipo inet do Postgres serializado como string).
      setSessions((data ?? []) as unknown as UserSession[]);
      setErro(null);
    } catch (e: unknown) {
      logger.error('[useSessions] Falha ao buscar sessões:', e);
      setErro('Não foi possível carregar as sessões ativas desta conta.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const createSession = async () => {
    if (!user) return;

    try {
      const deviceInfo = parseUserAgent(navigator.userAgent);

      // E-012: o navegador não consulta mais terceiros (ipify) para o IP. A
      // linha nasce sem IP e a edge `validate-ip-geo` grava o IP lido dos
      // headers do proxy. ATENÇÃO: isso não torna o IP confiável — as policies
      // "Users can insert/update own sessions" ainda deixam o próprio usuário
      // gravar `ip_address` via PostgREST. Falta revogar a coluna para
      // `authenticated` (DDL) e a edge gravar com service_role após conferir o
      // dono da sessão. Hoje `createSession` não tem chamador no app.
      const { data: criada, error } = await supabase
        .from('user_sessions')
        .insert({
          user_id: user.id,
          device_info: deviceInfo,
          ip_address: null,
          user_agent: navigator.userAgent,
          is_current: true,
          last_active: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (error) {
        logger.error('[useSessions] Erro ao criar sessão:', error);
      } else if (criada?.id) {
        const { error: ipError } = await supabase.functions.invoke('validate-ip-geo', {
          body: { session_id: criada.id },
        });
        if (ipError) logger.warn('[useSessions] IP da sessão não registrado', ipError);
      }

      await fetchSessions();
    } catch {
      // Silently fail - session creation is not critical
    }
  };

  const revokeSession = async (sessionId: string) => {
    try {
      // `select` porque o banco pode não alterar nada sem devolver erro: sem
      // conferir a linha, a tela dizia "encerrada" com a sessão ainda aberta.
      const { data: encerradas, error } = await supabase
        .from('user_sessions')
        .update({
          revoked: true,
          revoked_at: new Date().toISOString(),
        })
        .eq('id', sessionId)
        .select('id');

      if (error) throw error;
      if (!encerradas?.length) {
        toast.error('Esta sessão não pôde ser encerrada sozinha. Use "Encerrar Outras".');
        return;
      }

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success('Sessão encerrada');
    } catch (error: unknown) {
      logger.error('[useSessions] Erro ao encerrar sessão:', error);
      toast.error('Erro ao encerrar sessão');
    }
  };

  const revokeAllOtherSessions = async () => {
    if (!user) return;

    try {
      // Encerra de verdade os logins abertos nos outros aparelhos; marcar a
      // linha em `user_sessions` não derruba ninguém.
      const { error } = await supabase.auth.signOut({ scope: 'others' });

      if (error) throw error;

      setSessions((prev) => prev.filter((s) => s.is_current));
      toast.success('Todas as outras sessões foram encerradas');
    } catch (error: unknown) {
      logger.error('[useSessions] Erro ao encerrar sessões:', error);
      toast.error('Erro ao encerrar sessões');
    }
  };

  const updateLastActivity = async (sessionId: string) => {
    try {
      // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
      await supabase
        .from('user_sessions')
        .update({ last_active: new Date().toISOString() })
        .eq('id', sessionId);
    } catch {
      // Silently fail - activity update is not critical
    }
  };

  return {
    sessions,
    isLoading,
    erro,
    parseUserAgent,
    createSession,
    revokeSession,
    revokeAllOtherSessions,
    updateLastActivity,
    refresh: fetchSessions,
  };
}
