import { useState, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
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
        setGeoData({
          ip: ipServidor.current,
          country: typeof data.country === 'string' ? data.country : null,
        });
      }
      if (data && data.allowed === false) {
        if (data.reason === 'blocked_ip' || data.reason === 'ip_not_allowlisted') {
          setIpBlocked(true);
        }
        if (data.reason === 'country_not_allowlisted') {
          setGeoBlocked(true);
        }
        return {
          allowed: false,
          reason:
            data.reason === 'blocked_ip'
              ? 'IP bloqueado por atividade suspeita'
              : data.reason === 'ip_not_allowlisted'
                ? `IP ${data.ip ?? ''} não autorizado para acesso`
                : data.reason === 'country_not_allowlisted'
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

  const logLoginAttempt = useCallback(
    async (email: string, success: boolean, blockedReason?: string) => {
      try {
        // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
        await supabase.from('login_attempts').insert({
          email: email,
          ip_address: ipServidor.current,
          user_agent: navigator.userAgent,
          success,
          blocked_reason: blockedReason || null,
        });
      } catch (error: unknown) {
        logger.error('Erro ao registrar tentativa de login:', error);
      }
    },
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
    resetBlocks,
  };
}
