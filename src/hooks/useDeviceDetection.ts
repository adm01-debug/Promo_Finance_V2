import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import {
  montarInfoDispositivo,
  ipParaInet,
  descricaoAlertaNovoDispositivo,
  type DadosNavegador,
  type InfoDispositivo,
} from '@/lib/seguranca-dispositivos';

async function sendDeviceAlertEmail(
  userId: string,
  email: string,
  deviceInfo: InfoDispositivo
): Promise<boolean> {
  try {
    const { error } = await supabase.functions.invoke('send-device-alert', {
      body: {
        userId,
        email,
        browser: deviceInfo.browser,
        os: deviceInfo.os,
        deviceType: deviceInfo.deviceType,
        timestamp: new Date().toISOString(),
      },
    });

    if (error) {
      logger.error('Error sending device alert email:', error);
      return false;
    }
    logger.debug('Device alert email sent successfully');
    return true;
  } catch (error: unknown) {
    logger.error('Error invoking send-device-alert function:', error);
    return false;
  }
}

function lerDadosNavegador(): DadosNavegador {
  return {
    userAgent: navigator.userAgent,
    resolucao: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    idioma: navigator.language,
    plataforma: navigator.platform,
  };
}

/** IP e país resolvidos pelo servidor (edge `validate-ip-geo`); nunca vêm do navegador. */
export interface OrigemLogin {
  ip?: string | null;
  country?: string | null;
}

export function useDeviceDetection() {
  const [isNewDevice, setIsNewDevice] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const checkDevice = useCallback(
    async (userId: string, origem: OrigemLogin = {}): Promise<boolean> => {
      setIsChecking(true);
      try {
        const deviceInfo = montarInfoDispositivo(lerDadosNavegador());
        const ip = ipParaInet(origem.ip);
        const agora = new Date().toISOString();

        const { data: existingDevice, error: checkError } = await supabase
          .from('user_devices')
          .select('id')
          .eq('user_id', userId)
          .eq('device_fingerprint', deviceInfo.fingerprint)
          .maybeSingle();

        if (checkError) {
          logger.error('[useDeviceDetection] Error checking device:', checkError);
          return false;
        }

        if (existingDevice) {
          const { error: erroUpdate } = await supabase
            .from('user_devices')
            .update({
              last_seen_at: agora,
              user_agent: deviceInfo.userAgent,
              ...(ip ? { ip_address: ip } : {}),
              ...(origem.country ? { location_country: origem.country } : {}),
            })
            .eq('id', existingDevice.id);
          if (erroUpdate) logger.warn('[useDeviceDetection] Error updating device:', erroUpdate);

          setIsNewDevice(false);
          return false;
        }

        const { data: newDevice, error: insertError } = await supabase
          .from('user_devices')
          .insert({
            user_id: userId,
            device_fingerprint: deviceInfo.fingerprint,
            user_agent: deviceInfo.userAgent,
            browser: deviceInfo.browser,
            os: deviceInfo.os,
            device_name: deviceInfo.deviceName,
            ip_address: ip,
            location_country: origem.country ?? null,
          })
          .select('id')
          .single();

        if (insertError) {
          logger.error('[useDeviceDetection] Error registering device:', insertError);
          return false;
        }

        const { data: alerta, error: erroAlerta } = await supabase
          .from('new_device_alerts')
          .insert({
            user_id: userId,
            device_id: newDevice.id,
            user_agent: deviceInfo.userAgent,
            ip_address: ip,
          })
          .select('id')
          .single();
        if (erroAlerta) logger.warn('[useDeviceDetection] Error saving device alert:', erroAlerta);

        setIsNewDevice(true);

        const { data: profile, error: erroProfile } = await supabase
          .from('profiles')
          .select('email')
          .eq('id', userId)
          .maybeSingle();
        if (erroProfile) logger.warn('[useDeviceDetection.ts] leitura falhou', erroProfile);

        if (profile?.email) {
          void sendDeviceAlertEmail(userId, profile.email, deviceInfo).then(async (enviado) => {
            if (!enviado || !alerta) return;
            const { error: erroMarca } = await supabase
              .from('new_device_alerts')
              .update({ email_sent: true, sent_at: new Date().toISOString() })
              .eq('id', alerta.id);
            if (erroMarca) logger.warn('[useDeviceDetection] Error marking alert sent:', erroMarca);
          });
        }

        toast.warning('Novo dispositivo detectado', {
          description: descricaoAlertaNovoDispositivo(deviceInfo, origem.country),
          duration: 10000,
          action: {
            label: 'Ver dispositivos',
            onClick: () => (window.location.href = '/seguranca'),
          },
        });

        return true;
      } catch (error: unknown) {
        logger.error('[useDeviceDetection] Device detection error:', error);
        return false;
      } finally {
        setIsChecking(false);
      }
    },
    []
  );

  const getKnownDevices = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_seen_at', { ascending: false });

    if (error) {
      logger.error('[useDeviceDetection] Error fetching devices:', error);
      return [];
    }

    return data || [];
  }, []);

  const removeDevice = useCallback(async (deviceId: string) => {
    const { error } = await supabase.from('user_devices').delete().eq('id', deviceId);

    if (error) {
      toast.error('Erro ao remover dispositivo');
      return false;
    }

    toast.success('Dispositivo removido');
    return true;
  }, []);

  const trustDevice = useCallback(async (deviceId: string, trusted: boolean) => {
    const { error } = await supabase
      .from('user_devices')
      .update({ is_trusted: trusted })
      .eq('id', deviceId);

    if (error) {
      toast.error('Erro ao atualizar dispositivo');
      return false;
    }

    toast.success(trusted ? 'Dispositivo marcado como confiável' : 'Dispositivo desmarcado');
    return true;
  }, []);

  return {
    isNewDevice,
    isChecking,
    checkDevice,
    getKnownDevices,
    removeDevice,
    trustDevice,
  };
}
