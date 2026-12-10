import { useState, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { logger } from '@/lib/logger';

interface GeoData {
  ip: string | null;
  country: string | null;
}

interface ValidationResult {
  allowed: boolean;
  reason?: string;
}

export function useAuthValidation() {
  const [geoData, setGeoData] = useState<GeoData>({ ip: null, country: null });
  const [ipBlocked, setIpBlocked] = useState(false);
  const [geoBlocked, setGeoBlocked] = useState(false);

  // E-012: IP/país vêm só da edge `validate-ip-geo` (headers do proxy), nunca
  // de serviço de terceiros chamado pelo navegador (ipapi.co / api.ipify.org).
  // Ref para quem roda no mesmo fluxo de login logo após validateIp().
  const ipServidor = useRef<string | null>(null);
  const paisServidor = useRef<string | null>(null);

  const validateIp = useCallback(async (): Promise<ValidationResult> => {
    // Validação IP/Geo agora é feita 100% no servidor pela edge function
    // `validate-ip-geo`, que resolve o IP real via headers do proxy e
    // aplica as regras de allowed_ips / allowed_countries / blocked_ips.
    // Este hook mantém a interface por compatibilidade com o fluxo de login.
    try {
      const { data, error } = await supabase.functions.invoke('validate-ip-geo', {
        body: {},
      });
      if (error) throw error;
      if (data) {
        ipServidor.current = typeof data.ip === 'string' ? data.ip : null;
        paisServidor.current = typeof data.country === 'string' ? data.country : null;
        setGeoData({
          ip: ipServidor.current,
          country: typeof data.country === 'string' ? data.country : null,
        });
      }
      if (data && data.allowed === false) {
        if (data.reason === 'blocked_ip' || data.reason === 'ip_not_allowlisted') {
          setIpBlocked(true);
        }
        if (data.reason === 'country_not_allowlisted' || data.reason === 'country_blocked') {
          setGeoBlocked(true);
        }
        return {
          allowed: false,
          reason:
            data.reason === 'blocked_ip'
              ? 'IP bloqueado por atividade suspeita'
              : data.reason === 'ip_not_allowlisted'
                ? `IP ${data.ip ?? ''} não autorizado para acesso`
                : data.reason === 'country_not_allowlisted' || data.reason === 'country_blocked'
                  ? `Acesso não permitido do país: ${data.country ?? ''}`
                  : 'Acesso negado pela política de segurança',
        };
      }
      return { allowed: true };
    } catch (error: unknown) {
      logger.error('Erro ao validar IP/Geo (servidor):', error);
      // Fail-open para não travar login em caso de indisponibilidade da função.
      return { allowed: true };
    }
  }, []);

  const validateGeo = useCallback(async (): Promise<ValidationResult> => {
    // Coberto por validateIp (mesma edge function faz IP + Geo em uma chamada).
    return { allowed: true };
  }, []);

  const checkBlockedIp = useCallback(async (): Promise<boolean> => {
    const ip = ipServidor.current;
    if (!ip) return false;

    try {
      const { data: blockedIp, error: erroBlockedIp } = await supabase
        .from('blocked_ips')
        .select('id')
        .eq('ip_address', ip)
        .is('unblocked_at', null)
        .maybeSingle();
      if (erroBlockedIp) throw erroBlockedIp;

      if (blockedIp) {
        setIpBlocked(true);
        return true;
      }
      return false;
    } catch (error: unknown) {
      logger.error('Erro ao verificar IP bloqueado:', error);
      return false;
    }
  }, []);

  /**
   * Registra a tentativa de login. O insert direto em `login_attempts` era
   * recusado por RLS antes do login (`permission denied`): as policies só
   * liberam INSERT para admin/manager, então nada era gravado e o bloqueio por
   * tentativas nunca disparava. As rotinas abaixo rodam no banco, sem expor o
   * contador: expor `record_failed_login` a `anon` faria qualquer terceiro
   * trancar a conta de um funcionário só chutando o e-mail dele.
   */
  const logLoginAttempt = useCallback(
    async (email: string, success: boolean, blockedReason?: string) => {
      if (success) {
        // Só `authenticated` executa a limpeza; se o RPC faltar (banco ainda sem
        // a migration), o login não pode falhar por causa disso.
        // `as unknown`: a migration da etapa R2 pode não estar aplicada no banco,
        // então o RPC não aparece nos tipos gerados.
        const { error: erroLimpeza } = await supabaseDyn.rpc('r2top5_limpa_tentativas', {
          p_email: email,
        });
        if (erroLimpeza) logger.error('Erro ao limpar tentativas de login:', erroLimpeza);
        return;
      }

      if (typeof supabase.rpc !== 'function') return;

      // Idem: função fora dos tipos gerados enquanto a migration não sobe.
      const { data, error } = await supabaseDyn.rpc<
        Array<{ bloqueado?: boolean; motivo?: string; tentativas?: number }>
      >('r2top5_registra_tentativa_falha', {
        p_email: email,
        p_ip_address: ipServidor.current ?? undefined,
        p_user_agent: typeof navigator === 'undefined' ? undefined : navigator.userAgent,
      });

      if (error) {
        logger.error('Erro ao registrar tentativa de login:', error);
        return;
      }

      const registro = Array.isArray(data) ? data[0] : data;
      if (!registro?.bloqueado) return;

      logger.warn('Conta bloqueada por tentativas de login', {
        motivo: registro.motivo ?? blockedReason,
        tentativas: registro.tentativas,
      });
      toast.warning(registro.motivo ?? 'Conta temporariamente bloqueada por tentativas de login.');
    },
    []
  );

  /** IP/país da última validação no servidor (para registrar o dispositivo logo após o login). */
  const obterOrigemLogin = useCallback(
    () => ({ ip: ipServidor.current, country: paisServidor.current }),
    []
  );

  const resetBlocks = useCallback(() => {
    setIpBlocked(false);
    setGeoBlocked(false);
  }, []);

  return {
    geoData,
    ipBlocked,
    geoBlocked,
    validateIp,
    validateGeo,
    checkBlockedIp,
    logLoginAttempt,
    obterOrigemLogin,
    resetBlocks,
  };
}
