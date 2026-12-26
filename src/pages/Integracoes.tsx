import { motion } from 'framer-motion';
import type { SVGProps } from 'react';
import {
  Link2,
  Zap,
  Phone,
  Globe,
  Package,
  CreditCard,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Code2,
  Database,
  Key,
  Beaker,
  RotateCcw,
  Workflow,
} from 'lucide-react';
import { useUrlTab } from '@/hooks/useUrlTab';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OpenFinancePanel } from '@/components/integracoes/OpenFinancePanel';
import { WhatsAppConfigPanel } from '@/components/integracoes/WhatsAppConfigPanel';
import { BitrixWebhookPanel } from '@/components/integracoes/BitrixWebhookPanel';
import { BitrixConexaoCard } from '@/components/integracoes/BitrixConexaoStatus';
import { BitrixEstagiosPanel } from '@/components/integracoes/BitrixEstagiosPanel';
import { DocumentacaoAPI } from '@/components/api/DocumentacaoAPI';
import { ENDPOINTS_API } from '@/components/api/endpoints-api';
import { WebhookSimulator } from '@/components/admin/WebhookSimulator';
import { WebhookReplayPanel } from '@/components/integracoes/WebhookReplayPanel';
import { Separator } from '@/components/ui/separator';
import { Link } from 'react-router-dom';

const INTEGRACOES_TABS = [
  'open-finance',
  'whatsapp',
  'api-docs',
  'bitrix',
  'credentials',
  'simulation',
  'reprocessar',
] as const;

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

export default function Integracoes() {
  const [tab, setTab] = useUrlTab('open-finance', INTEGRACOES_TABS);

  const integrations = [
    {
      name: 'Bling ERP v3',
      href: '/bling',
      desc: 'Sincronização de notas, produtos e pedidos',
      status: 'ativo',
      icon: Package,
      category: 'ERP',
    },
    {
      name: 'Asaas Pagamentos',
      href: '/asaas',
      desc: 'Emissão de boletos, pix e cobranças',
      status: 'ativo',
      icon: CreditCard,
      category: 'Fintech',
    },
    {
      name: 'Bitrix24 CRM',
      href: '/bitrix24',
      desc: 'Sincronização de contatos e negócios',
      status: 'configurando',
      icon: Link2,
      category: 'CRM',
    },
    {
      name: 'WhatsApp IA',
      desc: 'Chatbot inteligente e régua proativa',
      status: 'ativo',
      icon: Phone,
      category: 'Comunicação',
    },
  ];

  /**
   * Item 43 da auditoria de pendências: os quatro KPIs eram literais fixos
   * ("Ativas: 4", "Em Configuração: 2", "Endpoints API: 54",
   * "Requisições/24h: 12.4k") sem nenhuma fonte — nem batiam com a lista de
   * conectores logo abaixo (3 ativos, 1 em configuração). Agora as contagens
   * derivam da lista, os endpoints vêm de DocumentacaoAPI, e o tráfego por
   * integração aparece como não instrumentado em vez de ser inventado.
   */
  const conectoresAtivos = integrations.filter((int) => int.status === 'ativo').length;
  const conectoresEmConfiguracao = integrations.filter(
    (int) => int.status === 'configurando'
  ).length;
  const integrationStats = [
    {
      label: 'Ativas',
      value: String(conectoresAtivos),
      icon: CheckCircle2,
      color: 'text-success',
    },
    {
      label: 'Em Configuração',
      value: String(conectoresEmConfiguracao),
      icon: RefreshCw,
      color: 'text-warning',
    },
    {
      label: 'Endpoints documentados',
      value: String(ENDPOINTS_API.length),
      icon: Code2,
      color: 'text-primary',
    },
    {
      label: 'Requisições/24h',
      value: '—',
      icon: Zap,
      color: 'text-muted-foreground',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Link2 className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Hub de Integrações</h1>
            <p className="text-muted-foreground">Central de comando do ecossistema conectado</p>
          </div>
        </div>
        <Button
          className="gap-2"
          disabled
          title="O catálogo de conectores ainda não foi implantado: as quatro integrações disponíveis já estão listadas abaixo."
        >
          <Plus className="h-4 w-4" /> Nova Integração
        </Button>
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {integrationStats.map((stat) => (
          <Card key={stat.label} className="border-border/50 shadow-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
                  {stat.label}
                </p>
                <p className={`text-2xl font-black mt-1 ${stat.color}`}>{stat.value}</p>
              </div>
              <stat.icon className={`h-8 w-8 opacity-20 ${stat.color}`} />
            </CardContent>
          </Card>
        ))}
      </motion.div>

      <p className="-mt-2 text-xs text-muted-foreground">
        Contagens derivadas dos conectores listados abaixo; endpoints são os documentados na aba API
        &amp; Webhooks. O tráfego por integração ainda não é instrumentado — por isso
        &quot;Requisições/24h&quot; aparece vazio.
      </p>

      {/* Quick List */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {integrations.map((int) => {
          // Etapa 195 / ACH-UI-07, ACH-UI-05: o card prometia clique (ponteiro
          // em forma de mão + ícone de abrir no hover) sem nenhum comportamento.
          // Quem tem tela de destino vira <Link> de verdade (teclado e nova
          // aba); quem não tem deixa de prometer.
          const card = (
            <Card
              key={int.name}
              className={`group hover:border-primary/50 transition-all ${int.href ? 'cursor-pointer' : ''}`}
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div
                    className={`p-2 rounded-lg ${int.status === 'ativo' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}
                  >
                    <int.icon className="h-5 w-5" />
                  </div>
                  <Badge
                    variant={int.status === 'ativo' ? 'success' : 'warning'}
                    className="text-[10px]"
                  >
                    {int.status.toUpperCase()}
                  </Badge>
                </div>
                <div>
                  <h4 className="font-bold group-hover:text-primary transition-colors">
                    {int.name}
                  </h4>
                  <p className="text-xs text-muted-foreground line-clamp-1">{int.desc}</p>
                </div>
                <div className="pt-2 border-t flex items-center justify-between">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">
                    {int.category}
                  </span>
                  {int.href ? (
                    <ExternalLink className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity" />
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
          return int.href ? (
            <Link key={int.name} to={int.href} className="contents">
              {card}
            </Link>
          ) : (
            card
          );
        })}
      </motion.div>

      <Separator className="opacity-50" />

      {/* Tabs for detailed config */}
      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab} className="space-y-6">
          <TabsList className="bg-muted/50 p-1 rounded-xl">
            <TabsTrigger value="open-finance" className="gap-2 rounded-lg">
              <Globe className="h-4 w-4" /> Open Finance
            </TabsTrigger>
            <TabsTrigger value="whatsapp" className="gap-2 rounded-lg">
              <Phone className="h-4 w-4" /> WhatsApp Config
            </TabsTrigger>
            <TabsTrigger value="api-docs" className="gap-2 rounded-lg">
              <Code2 className="h-4 w-4" /> API & Webhooks
            </TabsTrigger>
            <TabsTrigger value="bitrix" className="gap-2 rounded-lg">
              <Workflow className="h-4 w-4" /> Bitrix24
            </TabsTrigger>
            <TabsTrigger value="credentials" className="gap-2 rounded-lg">
              <Key className="h-4 w-4" /> Credenciais
            </TabsTrigger>
            <TabsTrigger value="simulation" className="gap-2 rounded-lg">
              <Beaker className="h-4 w-4" /> Simulação em Massa
            </TabsTrigger>
            <TabsTrigger value="reprocessar" className="gap-2 rounded-lg">
              <RotateCcw className="h-4 w-4" /> Reprocessar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="open-finance" className="space-y-6">
            <OpenFinancePanel />
          </TabsContent>

          <TabsContent value="whatsapp" className="space-y-6">
            <WhatsAppConfigPanel />
          </TabsContent>

          <TabsContent value="api-docs" className="space-y-6">
            <DocumentacaoAPI />
          </TabsContent>

          <TabsContent value="bitrix" className="space-y-6">
            <BitrixConexaoCard />
            <BitrixEstagiosPanel />
            <BitrixWebhookPanel />
          </TabsContent>

          <TabsContent value="credentials">
            <Card className="border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  Cofre de Credenciais
                </CardTitle>
                <CardDescription>
                  Gerencie suas chaves de API e segredos de forma segura
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-muted/30 p-8 rounded-xl border border-dashed text-center">
                  <Database className="h-10 w-10 mx-auto mb-4 text-muted-foreground/30" />
                  <p className="text-sm text-muted-foreground">
                    As credenciais são protegidas por criptografia de nível militar AES-256-GCM.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4 gap-2"
                    disabled
                    title="A rotação de chaves master ainda não foi implantada; nenhuma chave é rotacionada por este botão."
                  >
                    <RefreshCw className="h-4 w-4" /> Rotacionar Chaves Master
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="simulation" className="space-y-6">
            <WebhookSimulator />
          </TabsContent>
          {/*
            A aba acima SIMULA um webhook de entrada. Esta reentrega os que já
            chegaram e falharam: a edge function `webhook-replay` existia em
            produção sem nenhum consumidor no front.
          */}
          <TabsContent value="reprocessar" className="space-y-6">
            <WebhookReplayPanel />
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}

function Plus(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}
