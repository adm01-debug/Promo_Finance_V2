import { motion } from 'framer-motion';
import {
  Palette,
  Globe,
  Database,
  Zap,
  CreditCard,
  Save,
  Sparkles,
  Layout,
  Monitor,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BitrixConexaoBadge } from '@/components/integracoes/BitrixConexaoStatus';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTheme } from '@/components/theme/ThemeContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

interface Preferencias {
  notificacoesEmail: boolean;
  notificacoesPush: boolean;
  alertasVencimento: number;
  alertasFluxoCaixa: boolean;
  temaEscuro: boolean;
  formatoData: string;
  formatoMoeda: string;
  fusoHorario: string;
  backupAutomatico: boolean;
  frequenciaBackup: string;
}

interface SistemaTabProps {
  preferencias: Preferencias;
  onPreferenciasChange: (p: Preferencias) => void;
  onSave: () => void;
}

export function SistemaTab({ preferencias, onPreferenciasChange, onSave }: SistemaTabProps) {
  // O tema efetivo vem do ThemeContext (mesmo do Header); antes o switch só
  // gravava `temaEscuro` nas preferências e nada aplicava o tema.
  const { setTheme, isDark } = useTheme();
  const set = (key: keyof Preferencias, value: string | boolean) =>
    onPreferenciasChange({ ...preferencias, [key]: value });

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              Aparência
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Tema Escuro</p>
                <p className="text-sm text-muted-foreground">Alternar entre claro e escuro</p>
              </div>
              <Switch
                checked={isDark}
                onCheckedChange={(v) => {
                  setTheme(v ? 'dark' : 'light');
                  set('temaEscuro', v);
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layout className="h-5 w-5" /> Layout e UX
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Sidebar Compacta</p>
                <p className="text-sm text-muted-foreground">
                  Iniciar com o menu lateral recolhido
                </p>
              </div>
              <Switch checked={false} disabled title="Ainda não configurável" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Animações de Transição</p>
                <p className="text-sm text-muted-foreground">Efeitos suaves ao mudar de página</p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Sons de Notificação</p>
                <p className="text-sm text-muted-foreground">
                  Alertas sonoros para eventos críticos
                </p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5" /> Desempenho
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Lazy Loading Avançado</p>
                <p className="text-sm text-muted-foreground">
                  Otimiza o carregamento de módulos pesados
                </p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Cache de Dados IA</p>
                <p className="text-sm text-muted-foreground">
                  Persistência local para respostas instantâneas
                </p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Regionalização
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="sistema-formato-de-data">Formato de Data</Label>
              <Select value={preferencias.formatoData} onValueChange={(v) => set('formatoData', v)}>
                <SelectTrigger id="sistema-formato-de-data">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dd/MM/yyyy">DD/MM/AAAA</SelectItem>
                  <SelectItem value="MM/dd/yyyy">MM/DD/AAAA</SelectItem>
                  <SelectItem value="yyyy-MM-dd">AAAA-MM-DD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sistema-fuso-horario">Fuso Horário</Label>
              <Select value={preferencias.fusoHorario} onValueChange={(v) => set('fusoHorario', v)}>
                <SelectTrigger id="sistema-fuso-horario">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="America/Sao_Paulo">Brasília (GMT-3)</SelectItem>
                  <SelectItem value="America/Manaus">Manaus (GMT-4)</SelectItem>
                  <SelectItem value="America/Recife">Recife (GMT-3)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Backup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Backup Automático</p>
                <p className="text-sm text-muted-foreground">Criar backups automaticamente</p>
              </div>
              <Switch
                checked={preferencias.backupAutomatico}
                onCheckedChange={(v) => set('backupAutomatico', v)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sistema-frequencia">Frequência</Label>
              <Select
                value={preferencias.frequenciaBackup}
                onValueChange={(v) => set('frequenciaBackup', v)}
              >
                <SelectTrigger id="sistema-frequencia">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="diario">Diário</SelectItem>
                  <SelectItem value="semanal">Semanal</SelectItem>
                  <SelectItem value="mensal">Mensal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              A preferência fica salva, mas não há rotina automática de backup implementada: as
              cópias são feitas pela infraestrutura do banco de dados.
            </p>
          </CardContent>
        </Card>
        <Card className="premium-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-primary">
              <Sparkles className="h-5 w-5" /> Inteligência Preditiva
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Motor Quantum-Sentinel</p>
                <p className="text-sm text-muted-foreground">
                  Ativar análise preditiva de riscos e elisão fiscal IA
                </p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Sugestões em Tempo Real</p>
                <p className="text-sm text-muted-foreground">
                  Exibir insights do Expert IA durante a navegação
                </p>
              </div>
              <Switch checked disabled title="Ainda não configurável" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              Integrações
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-secondary/10">
                  <Zap className="h-4 w-4 text-secondary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Bitrix24 CRM</p>
                  <p className="text-xs text-muted-foreground">Sincronização bidirecional</p>
                </div>
              </div>
              <BitrixConexaoBadge />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-accent/10">
                  <CreditCard className="h-4 w-4 text-accent" />
                </div>
                <div>
                  <p className="font-medium text-sm">Open Banking</p>
                  <p className="text-xs text-muted-foreground">Dados bancários</p>
                </div>
              </div>
              <Badge variant="secondary">Pendente</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="flex justify-end">
        <Button onClick={onSave} className="gap-2">
          <Save className="h-4 w-4" />
          Salvar Configurações
        </Button>
      </div>
    </motion.div>
  );
}
