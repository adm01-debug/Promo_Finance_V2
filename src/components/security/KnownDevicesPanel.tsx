import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Monitor, Smartphone, Tablet, Trash2, Shield, ShieldOff } from 'lucide-react';
import { useDeviceDetection } from '@/hooks/useDeviceDetection';
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Skeleton } from '@/components/ui/skeleton';
import { detectarTipoDispositivo } from '@/lib/seguranca-dispositivos';

const DEVICE_DATE_FMT = "dd/MM/yyyy 'às' HH:mm";

function safeFormat(value: string | null | undefined): string {
  if (!value) return 'data indisponível';
  const d = new Date(value);
  if (isNaN(d.getTime())) return 'data indisponível';
  return format(d, DEVICE_DATE_FMT, { locale: ptBR });
}

interface Device {
  id: string;
  device_fingerprint: string;
  browser: string | null;
  os: string | null;
  user_agent: string | null;
  ip_address: string | null;
  location_country: string | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
  is_trusted: boolean | null;
}

export function KnownDevicesPanel() {
  const { user } = useAuth();
  const { getKnownDevices, removeDevice, trustDevice } = useDeviceDetection();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDevices = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const data = await getKnownDevices(user.id);
    setDevices((data || []) as unknown as Device[]);
    setLoading(false);
  }, [user, getKnownDevices]);

  useEffect(() => {
    if (user) {
      loadDevices();
    }
  }, [user, loadDevices]);

  const handleRemove = async (deviceId: string) => {
    const success = await removeDevice(deviceId);
    if (success) {
      setDevices(devices.filter((d) => d.id !== deviceId));
    }
  };

  const handleTrust = async (deviceId: string, trusted: boolean) => {
    const success = await trustDevice(deviceId, trusted);
    if (success) {
      setDevices(devices.map((d) => (d.id === deviceId ? { ...d, is_trusted: trusted } : d)));
    }
  };

  const getDeviceIcon = (type: string | null) => {
    switch (type?.toLowerCase()) {
      case 'mobile':
        return <Smartphone className="h-5 w-5" />;
      case 'tablet':
        return <Tablet className="h-5 w-5" />;
      default:
        return <Monitor className="h-5 w-5" />;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Dispositivos Conhecidos</CardTitle>
          <CardDescription>Carregando...</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Monitor className="h-5 w-5" />
          Dispositivos Conhecidos
        </CardTitle>
        <CardDescription>
          Gerencie os dispositivos que acessaram sua conta ({devices.length} dispositivos)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {devices.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nenhum dispositivo registrado ainda
          </p>
        ) : (
          <div className="space-y-4">
            {devices.map((device) => (
              <div
                key={device.id}
                className="flex items-center justify-between p-4 border rounded-lg bg-card"
              >
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-full bg-muted">
                    {getDeviceIcon(detectarTipoDispositivo(device.user_agent ?? ''))}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {device.browser || 'Navegador desconhecido'} -{' '}
                        {device.os || 'SO desconhecido'}
                      </span>
                      {device.is_trusted && (
                        <Badge variant="secondary" className="text-xs">
                          <Shield className="h-3 w-3 mr-1" />
                          Confiável
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <span>Primeiro acesso: {safeFormat(device.first_seen_at)}</span>
                      <span className="mx-2">•</span>
                      <span>Último acesso: {safeFormat(device.last_seen_at)}</span>
                    </div>
                    {(device.ip_address || device.location_country) && (
                      <div className="text-xs text-muted-foreground">
                        {device.ip_address && <span>IP: {device.ip_address}</span>}
                        {device.ip_address && device.location_country && (
                          <span className="mx-2">•</span>
                        )}
                        {device.location_country && <span>País: {device.location_country}</span>}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleTrust(device.id, !device.is_trusted)}
                    title={device.is_trusted ? 'Remover confiança' : 'Marcar como confiável'}
                  >
                    {device.is_trusted ? (
                      <ShieldOff className="h-4 w-4" />
                    ) : (
                      <Shield className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemove(device.id)}
                    className="text-destructive hover:text-destructive"
                    title="Remover dispositivo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
