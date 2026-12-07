import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MFASettings } from '@/components/auth/MFASettings';
import { RateLimitDashboard } from '@/components/security/RateLimitDashboard';
import { SecuritySettings } from '@/components/configuracoes/SecuritySettings';
import { KnownDevicesPanel } from '@/components/security/KnownDevicesPanel';
import { EventosSegurancaTab } from '@/components/security/EventosSegurancaTab';
import { GeoRestrictionPanel } from '@/components/security/GeoRestrictionPanel';
import { IpWhitelistPanel } from '@/components/security/IpWhitelistPanel';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { useAuth } from '@/hooks/useAuth';
import { useUrlTab } from '@/hooks/useUrlTab';
import {
  Shield,
  Key,
  Activity,
  Settings,
  UserCog,
  Monitor,
  Globe,
  Network,
  ShieldAlert,
} from 'lucide-react';

const SEGURANCA_TABS = ['mfa', 'devices'] as const;
const SEGURANCA_TABS_ADMIN = [
  ...SEGURANCA_TABS,
  'geo',
  'ips',
  'settings',
  'ratelimit',
  'audit',
] as const;

const SEGURANCA_TABS_ADMIN_GLOBAL = [...SEGURANCA_TABS_ADMIN, 'eventos'] as const;

export default function Seguranca() {
  const { isAdmin, isAdminGlobal } = useAuth();
  const abasValidas = isAdminGlobal
    ? SEGURANCA_TABS_ADMIN_GLOBAL
    : isAdmin
      ? SEGURANCA_TABS_ADMIN
      : SEGURANCA_TABS;
  const [tab, setTab] = useUrlTab('mfa', abasValidas);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="container mx-auto p-6 space-y-6"
    >
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Shield className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Central de Segurança</h1>
          <p className="text-muted-foreground">
            Gerencie autenticação, permissões e monitoramento de segurança
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList
          className={`grid w-full grid-cols-3 ${isAdminGlobal ? 'lg:grid-cols-8' : 'lg:grid-cols-7'}`}
        >
          <TabsTrigger value="mfa" className="gap-2">
            <Key className="h-4 w-4" />
            <span className="hidden sm:inline">Minha Conta</span>
          </TabsTrigger>
          <TabsTrigger value="devices" className="gap-2">
            <Monitor className="h-4 w-4" />
            <span className="hidden sm:inline">Dispositivos</span>
          </TabsTrigger>
          {isAdmin && (
            <>
              <TabsTrigger value="geo" className="gap-2">
                <Globe className="h-4 w-4" />
                <span className="hidden sm:inline">Geográfico</span>
              </TabsTrigger>
              <TabsTrigger value="ips" className="gap-2">
                <Network className="h-4 w-4" />
                <span className="hidden sm:inline">IPs permitidos</span>
              </TabsTrigger>
              <TabsTrigger value="settings" className="gap-2">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Configurações</span>
              </TabsTrigger>
              <TabsTrigger value="ratelimit" className="gap-2">
                <Activity className="h-4 w-4" />
                <span className="hidden sm:inline">Rate Limit</span>
              </TabsTrigger>
              <TabsTrigger value="audit" className="gap-2">
                <UserCog className="h-4 w-4" />
                <span className="hidden sm:inline">Auditoria</span>
              </TabsTrigger>
            </>
          )}
          {isAdminGlobal && (
            <TabsTrigger value="eventos" className="gap-2" title="Eventos de segurança">
              <ShieldAlert className="h-4 w-4" />
              <span className="hidden sm:inline">Eventos</span>
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="mfa" className="mt-6">
          <MFASettings />
        </TabsContent>

        <TabsContent value="devices" className="mt-6">
          <KnownDevicesPanel />
        </TabsContent>

        <PermissionGate permission="security.manage">
          <TabsContent value="geo" className="mt-6">
            <GeoRestrictionPanel />
          </TabsContent>

          <TabsContent value="ips" className="mt-6">
            <IpWhitelistPanel />
          </TabsContent>

          <TabsContent value="settings" className="mt-6">
            <SecuritySettings />
          </TabsContent>

          <TabsContent value="ratelimit" className="mt-6">
            <RateLimitDashboard />
          </TabsContent>

          <TabsContent value="audit" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Logs de Auditoria</CardTitle>
                <CardDescription>
                  Acesse os logs completos em Configurações → Logs de Auditoria
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Os logs de auditoria estão disponíveis na página dedicada.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </PermissionGate>

        {isAdminGlobal && (
          <TabsContent value="eventos" className="mt-6">
            <EventosSegurancaTab />
          </TabsContent>
        )}
      </Tabs>
    </motion.div>
  );
}
