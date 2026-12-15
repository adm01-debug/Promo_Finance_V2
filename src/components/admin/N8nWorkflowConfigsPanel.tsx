// COMPONENT: N8nWorkflowConfigsPanel
// Tela das configurações que a edge function `n8n-dispatch` lê para rotear
// eventos aos workflows do n8n. A tabela existia com RLS e zero linhas: sem
// cadastro, o dispatcher nunca envia nada.
import { useState } from 'react';
import { Loader2, Plus, Trash2, Workflow, TriangleAlert, Pencil } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { N8nDispatchLogsPanel } from '@/components/admin/N8nDispatchLogsPanel';
import {
  useN8nWorkflowConfigs,
  type N8nWorkflowConfig,
  type N8nWorkflowConfigInput,
} from '@/hooks/useN8nWorkflowConfigs';

const VAZIO: N8nWorkflowConfigInput = {
  name: '',
  event_type: '',
  webhook_url: '',
  enabled: true,
  min_risk_score: 0,
  max_risk_score: 100,
  retry_count: 3,
  timeout_ms: 15000,
};

function urlValida(valor: string): boolean {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function N8nWorkflowConfigsPanel() {
  const { configs, carregando, erro, criar, atualizar, alternar, excluir } =
    useN8nWorkflowConfigs();

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<N8nWorkflowConfig | null>(null);
  const [form, setForm] = useState<N8nWorkflowConfigInput>(VAZIO);
  const [paraExcluir, setParaExcluir] = useState<N8nWorkflowConfig | null>(null);

  const salvando = criar.isPending || atualizar.isPending;
  const formValido =
    form.name.trim() !== '' &&
    form.event_type.trim() !== '' &&
    urlValida(form.webhook_url) &&
    form.min_risk_score <= form.max_risk_score;

  function abrirNovo() {
    setEditando(null);
    setForm(VAZIO);
    setFormAberto(true);
  }

  function abrirEdicao(config: N8nWorkflowConfig) {
    setEditando(config);
    setForm({
      name: config.name,
      event_type: config.event_type,
      webhook_url: config.webhook_url,
      enabled: config.enabled,
      min_risk_score: config.min_risk_score,
      max_risk_score: config.max_risk_score,
      retry_count: config.retry_count,
      timeout_ms: config.timeout_ms,
    });
    setFormAberto(true);
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!formValido || salvando) return;
    const aoFechar = { onSuccess: () => setFormAberto(false) };
    if (editando) atualizar.mutate({ id: editando.id, ...form }, aoFechar);
    else criar.mutate(form, aoFechar);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Workflow className="h-5 w-5" /> Automações n8n
          </CardTitle>
          <CardDescription>
            Cada linha é um workflow que recebe eventos pela faixa de risco. Sem linha ativa, nada é
            enviado ao n8n.
          </CardDescription>
        </div>
        <Button onClick={abrirNovo} size="sm">
          <Plus className="mr-2 h-4 w-4" /> Nova automação
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {erro && (
          <Alert variant="error">
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Não foi possível carregar</AlertTitle>
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}

        {carregando && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {!carregando && !erro && configs.length === 0 && (
          <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded border border-dashed text-center">
            <Workflow className="h-7 w-7 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Nenhuma automação cadastrada — o roteamento para o n8n está parado.
            </p>
            <Button variant="outline" size="sm" onClick={abrirNovo}>
              Cadastrar a primeira
            </Button>
          </div>
        )}

        {!carregando &&
          configs.map((config) => (
            <div
              key={config.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded border p-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{config.name}</span>
                  <Badge variant={config.enabled ? 'default' : 'secondary'}>
                    {config.enabled ? 'Ativa' : 'Pausada'}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  evento <code>{config.event_type}</code> · risco {config.min_risk_score}–
                  {config.max_risk_score} · {config.retry_count} tentativas · {config.timeout_ms} ms
                </p>
                <p className="truncate text-xs text-muted-foreground">{config.webhook_url}</p>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={config.enabled}
                  aria-label={config.enabled ? 'Pausar automação' : 'Ativar automação'}
                  onCheckedChange={(enabled) => alternar.mutate({ id: config.id, enabled })}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Editar automação"
                  onClick={() => abrirEdicao(config)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Excluir automação"
                  onClick={() => setParaExcluir(config)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
      </CardContent>

      <N8nDispatchLogsPanel configs={configs} />

      <Dialog open={formAberto} onOpenChange={setFormAberto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar automação' : 'Nova automação'}</DialogTitle>
            <DialogDescription>
              O dispatcher só envia o evento para workflows ativos cuja faixa de risco contém o
              score do evento.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={salvar}>
            <div className="space-y-2">
              <Label htmlFor="n8n-nome">Nome</Label>
              <Input
                id="n8n-nome"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Alerta de inadimplência"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="n8n-evento">Tipo de evento</Label>
              <Input
                id="n8n-evento"
                value={form.event_type}
                onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                placeholder="conta_vencida"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="n8n-url">URL do webhook no n8n</Label>
              <Input
                id="n8n-url"
                value={form.webhook_url}
                onChange={(e) => setForm({ ...form, webhook_url: e.target.value })}
                placeholder="https://n8n.exemplo.com/webhook/abc"
              />
              {form.webhook_url !== '' && !urlValida(form.webhook_url) && (
                <p className="text-xs text-destructive">Informe uma URL http(s) válida.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="n8n-min">Risco mínimo</Label>
                <Input
                  id="n8n-min"
                  type="number"
                  min={0}
                  max={100}
                  value={form.min_risk_score}
                  onChange={(e) => setForm({ ...form, min_risk_score: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="n8n-max">Risco máximo</Label>
                <Input
                  id="n8n-max"
                  type="number"
                  min={0}
                  max={100}
                  value={form.max_risk_score}
                  onChange={(e) => setForm({ ...form, max_risk_score: Number(e.target.value) })}
                />
              </div>
            </div>
            {form.min_risk_score > form.max_risk_score && (
              <p className="text-xs text-destructive">
                O risco mínimo não pode ser maior que o máximo.
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="n8n-retry">Tentativas</Label>
                <Input
                  id="n8n-retry"
                  type="number"
                  min={0}
                  max={10}
                  value={form.retry_count}
                  onChange={(e) => setForm({ ...form, retry_count: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="n8n-timeout">Timeout (ms)</Label>
                <Input
                  id="n8n-timeout"
                  type="number"
                  min={1000}
                  max={60000}
                  step={500}
                  value={form.timeout_ms}
                  onChange={(e) => setForm({ ...form, timeout_ms: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded bg-muted p-3">
              <Label htmlFor="n8n-ativa">Ativa</Label>
              <Switch
                id="n8n-ativa"
                checked={form.enabled}
                onCheckedChange={(enabled) => setForm({ ...form, enabled })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!formValido || salvando}>
                {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editando ? 'Salvar' : 'Criar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={paraExcluir !== null}
        onOpenChange={(abrir) => !abrir && setParaExcluir(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir “{paraExcluir?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              O n8n deixa de receber os eventos desse workflow. Não tem volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (paraExcluir) excluir.mutate(paraExcluir.id);
                setParaExcluir(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
