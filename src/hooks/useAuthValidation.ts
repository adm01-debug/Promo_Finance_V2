import { useState, useRef, useCallback } from 'react';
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
  /** Depois de entrar por outro caminho (biometria), zera as tentativas da própria conta. */
  const limparTentativas = useCallback(async (email: string) => {
    // Só `authenticated` executa a limpeza; se o RPC faltar, o login não pode falhar por isso.
    const { error } = await supabaseDyn.rpc('r2top5_limpa_tentativas', { p_email: email });
    if (error) logger.error('Erro ao limpar tentativas de login:', error);
  }, []);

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
    limparTentativas,
    obterOrigemLogin,
    resetBlocks,
  };
}
