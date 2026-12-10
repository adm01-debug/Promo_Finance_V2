// COMPONENT: N8nDispatchLogsPanel
// Histórico de envios da edge function `n8n-dispatch` (tabela n8n_dispatch_logs,
// só leitura). Mostra se o webhook chegou ao n8n, status HTTP, tentativa e erro.
import { useState } from 'react';
import { RefreshCw, TriangleAlert, ScrollText } from 'lucide-react';
import { CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { LIMITE_LOGS_N8N, useN8nDispatchLogs } from '@/hooks/useN8nDispatchLogs';
import type { N8nWorkflowConfig } from '@/hooks/useN8nWorkflowConfigs';

const TODAS = 'todas';

const formatarData = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

interface Props {
  configs: Pick<N8nWorkflowConfig, 'id' | 'name'>[];
}

export function N8nDispatchLogsPanel({ configs }: Props) {
  const [configId, setConfigId] = useState<string>(TODAS);
  const [apenasFalhas, setApenasFalhas] = useState(false);
  const { logs, carregando, erro, recarregar, atualizando } = useN8nDispatchLogs({
    configId: configId === TODAS ? undefined : configId,
    apenasFalhas,
  });

  const nomeDaConfig = (id: string | null) =>
    id ? (configs.find((c) => c.id === id)?.name ?? 'Automação removida') : '—';

  return (
    <CardContent className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ScrollText className="h-4 w-4" /> Logs de disparo
          </h3>
          <p className="text-xs text-muted-foreground">
            Últimos {LIMITE_LOGS_N8N} envios ao n8n, do mais recente para o mais antigo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={configId} onValueChange={setConfigId}>
            <SelectTrigger className="w-[220px]" aria-label="Filtrar por automação">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todas as automações</SelectItem>
              {configs.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Switch id="n8n-logs-falhas" checked={apenasFalhas} onCheckedChange={setApenasFalhas} />
            <Label htmlFor="n8n-logs-falhas" className="text-sm">
              Só falhas
            </Label>
          </div>

          <Button
            variant="outline"
            size="sm"
            aria-label="Atualizar logs"
            onClick={() => recarregar()}
            disabled={atualizando}
          >
            <RefreshCw className={`h-4 w-4 ${atualizando ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {erro && (
        <Alert variant="error">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Não foi possível carregar os logs</AlertTitle>
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}

      {carregando && (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      )}

      {!carregando && !erro && logs.length === 0 && (
        <div className="flex min-h-[100px] flex-col items-center justify-center gap-1 rounded border border-dashed text-center">
          <p className="text-sm text-muted-foreground">
            {apenasFalhas || configId !== TODAS
              ? 'Nenhum disparo encontrado com esses filtros.'
              : 'Nenhum disparo registrado ainda.'}
          </p>
        </div>
      )}

      {!carregando && !erro && logs.length > 0 && (
        <div className="overflow-x-auto rounded border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Automação</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead className="text-right">Risco</TableHead>
                <TableHead>Resultado</TableHead>
                <TableHead className="text-right">HTTP</TableHead>
                <TableHead className="text-right">Tentativa</TableHead>
                <TableHead className="text-right">Duração</TableHead>
                <TableHead>Erro</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap">
                    {formatarData(log.created_at)}
                  </TableCell>
                  <TableCell>{nomeDaConfig(log.config_id)}</TableCell>
                  <TableCell>
                    <code>{log.event_type}</code>
                  </TableCell>
                  <TableCell className="text-right">{log.risk_score ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant={log.success ? 'success' : 'destructive'}>
                      {log.success ? 'Enviado' : 'Falhou'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{log.response_status ?? '—'}</TableCell>
                  <TableCell className="text-right">{log.attempt}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    {log.duration_ms != null
                      ? `${log.duration_ms.toLocaleString('pt-BR')} ms`
                      : '—'}
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate" title={log.error ?? undefined}>
                    {log.error ?? '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </CardContent>
  );
}
