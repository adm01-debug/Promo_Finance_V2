import React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ShieldCheck,
  Globe,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { BackButton } from '@/components/navigation/BackButton';

export default function StatusPage() {
  const { data: healthData } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('health');
      if (error) throw error;
      return data;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Etapa 197 / ACH-UI-04: "não sei" não é "está bom". Sem resposta do health
  // (que é justamente o cenário de indisponibilidade) o serviço aparece como
  // desconhecido, não como operacional. Autenticação e storage ficam sempre
  // 'unknown': a edge `health` não os apura.
  const dynamicServices = [
    {
      id: 'api',
      name: 'API Core & Edge',
      status: healthData?.services?.edge_runtime?.status ?? 'unknown',
    },
    {
      id: 'db',
      name: 'Database (Supabase)',
      status: healthData?.services?.database?.status ?? 'unknown',
    },
    {
      id: 'realtime',
      name: 'Realtime (tempo real)',
      status: healthData?.services?.realtime?.status ?? 'unknown',
    },
    {
      id: 'asaas',
      name: 'Integração ASAAS',
      status: healthData?.services?.external_apis?.asaas?.status ?? 'unknown',
    },
    {
      id: 'bling',
      name: 'Integração Bling',
      status: healthData?.services?.external_apis?.bling?.status ?? 'unknown',
    },
    { id: 'auth', name: 'Autenticação & SSO', status: 'unknown' },
    { id: 'storage', name: 'File Storage', status: 'unknown' },
  ];

  const todosOperacionais =
    dynamicServices.length > 0 && dynamicServices.every((s) => s.status === 'operational');
  const servicosOperacionais = dynamicServices.filter((s) => s.status === 'operational').length;
  const ultimaVerificacao = healthData?.timestamp
    ? new Date(healthData.timestamp).toLocaleString('pt-BR')
    : 'sem resposta do monitoramento';

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'operational':
        return <CheckCircle2 className="h-5 w-5 text-success" />;
      case 'degraded':
        return <AlertTriangle className="h-5 w-5 text-warning" />;
      case 'outage':
        return <XCircle className="h-5 w-5 text-destructive" />;
      case 'unknown':
      default:
        return <Clock className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'operational':
        return 'bg-success/10 text-success border-success/20';
      case 'degraded':
        return 'bg-warning/10 text-warning border-warning/20';
      case 'outage':
        return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'unknown':
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      {/* Premium Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-5%] w-[60%] h-[60%] rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute bottom-[10%] right-[-15%] w-[50%] h-[50%] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      <div className="container mx-auto px-6 py-20 relative z-10 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-16 space-y-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${
              todosOperacionais
                ? 'bg-success/10 border border-success/20 text-success'
                : 'bg-muted border border-border text-muted-foreground'
            }`}
          >
            {todosOperacionais ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
            {todosOperacionais ? 'Todos os sistemas operacionais' : 'Status não confirmado'}
          </motion.div>
          <h1 className="text-5xl font-black tracking-tight">Status do Sistema</h1>
          <p className="text-foreground/40 text-lg">
            Monitoramento neural de infraestrutura em tempo real.
          </p>
        </div>

        {/* Services Status */}
        <Card className="bg-card/5 border-border backdrop-blur-xl mb-12 overflow-hidden">
          <div className="p-6 border-b border-border flex justify-between items-center bg-card/5">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              Status por Serviço
            </h3>
            <Badge variant="outline" className="border-line-2 text-foreground/40">
              Atualizado agora
            </Badge>
          </div>
          <CardContent className="p-0">
            <div className="divide-y divide-line">
              {dynamicServices.map((service) => (
                <div
                  key={service.id}
                  className="p-6 flex justify-between items-center hover:bg-card/[0.02] transition-colors"
                >
                  <span className="font-medium text-foreground/80">{service.name}</span>
                  <div className="flex items-center gap-3">
                    <Badge className={getStatusColor(service.status)}>
                      {service.status === 'operational'
                        ? 'Operacional'
                        : service.status === 'degraded'
                          ? 'Degradado'
                          : service.status === 'outage'
                            ? 'Fora do Ar'
                            : 'Desconhecido'}
                    </Badge>
                    {getStatusIcon(service.status)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* SLA Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
          <div className="space-y-4">
            <h4 className="text-xl font-bold flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              Disponibilidade
            </h4>
            <p className="text-foreground/60 text-sm leading-relaxed">
              A meta de disponibilidade do Promo Finance é de <strong>99,5% ao mês</strong>, apurada
              pelo monitoramento desta página. Crédito por descumprimento não é automático: cada
              incidente é avaliado no contrato vigente.
            </p>
            <Button
              variant="link"
              className="text-primary p-0 h-auto gap-2"
              disabled
              title="Os Termos de Serviço ainda não foram publicados em uma página deste sistema."
            >
              Ler Termos de Serviço <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-6 rounded-2xl bg-primary/5 border border-primary/20 border-dashed">
            <p className="text-foreground/40 text-xs font-bold uppercase tracking-wider mb-4">
              Última verificação
            </p>
            <p className="text-sm text-foreground/60">{ultimaVerificacao}</p>
            <div className="mt-4 text-[10px] font-black text-primary uppercase">
              {servicosOperacionais} de {dynamicServices.length} serviços operacionais
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-12 border-t border-border text-center">
          <BackButton placement="page" showLabel fallbackPath="/" />
        </div>
      </div>
    </div>
  );
}
