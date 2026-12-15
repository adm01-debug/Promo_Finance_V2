import {
  Globe,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Braces,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useWebhooksLog, useWebhooksRecentes } from '@/hooks/useExtratoWebhooks';
import { formatDate, formatDateTime } from '@/lib/formatters';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { useReenfileirarWebhooks } from '@/hooks/useAsaasWebhookReplay';
import { infoStatusWebhook, webhookReenfileiravel } from '@/lib/asaas/webhooks';

/** Colunas reais de `webhooks_log` usadas na tela. */
interface WebhookLogRow {
  id: string;
  created_at: string;
  event_type?: string | null;
  source?: string | null;
  status?: string | null;
  error_message?: string | null;
  external_id?: string | null;
  attempts?: number | null;
  max_attempts?: number | null;
  next_retry_at?: string | null;
  last_error_at?: string | null;
  payload?: unknown;
}

export function WebhooksLogPanel() {
  const { data: webhooks, isLoading } = useWebhooksLog('asaas');
  const { data: recentes } = useWebhooksRecentes();
  const { isAdmin } = useAuth();
  const reenfileirar = useReenfileirarWebhooks();

  return (
    <div className="space-y-6">
      {/* Webhooks Recentes (View) */}
      {recentes && recentes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumo Recente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {recentes.slice(0, 4).map((r, i) => (
                <div key={i} className="p-3 rounded-lg border text-center">
                  <p className="text-xs text-muted-foreground">{r.evento}</p>
                  <p className="text-lg font-bold mt-1">{r.status_code}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Log completo */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Log de Webhooks</CardTitle>
              <CardDescription>Eventos recebidos do gateway de pagamento</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : !webhooks || webhooks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Globe className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>Nenhum webhook recebido</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
              {webhooks.map((wh) => (
                <WebhookRow
                  key={wh.id}
                  wh={wh}
                  podeReenfileirar={isAdmin}
                  reenfileirando={reenfileirar.isPending && reenfileirar.variables?.[0] === wh.id}
                  onReenfileirar={() => reenfileirar.mutate([wh.id])}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function WebhookRow({
  wh,
  podeReenfileirar,
  reenfileirando,
  onReenfileirar,
}: {
  wh: WebhookLogRow;
  podeReenfileirar: boolean;
  reenfileirando: boolean;
  onReenfileirar: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const info = infoStatusWebhook(wh.status);
  const falhou = wh.status === 'failed' || wh.status === 'dead';

  return (
    <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
      <div
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-accent/50 transition-colors"
        // Atalho de mouse na linha toda; pelo teclado o caminho é o botão de expandir
        // abaixo, cujo clique sobe até aqui (sem role=button aninhando outro botão).
        role="presentation"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          {wh.status === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : falhou ? (
            <XCircle className="h-4 w-4 text-destructive" />
          ) : (
            <Clock className="h-4 w-4 text-amber-500" />
          )}
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-sm font-mono">{wh.event_type}</p>
              {wh.external_id && (
                <Badge variant="outline" className="text-[10px] h-4">
                  ID ext.: {wh.external_id.slice(-8)}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {wh.source || 'asaas'} • ID: {wh.id.slice(0, 8)}
              {wh.attempts ? ` • tentativas: ${wh.attempts}/${wh.max_attempts ?? '?'}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end gap-1">
            <Badge variant={info.variante} className="text-[10px]">
              {info.rotulo}
            </Badge>
            <span className="text-[10px] text-muted-foreground">{formatDate(wh.created_at)}</span>
          </div>
          {podeReenfileirar && webhookReenfileiravel(wh.status) && (
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={reenfileirando}
              onClick={(e) => {
                e.stopPropagation();
                onReenfileirar();
              }}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              {reenfileirando ? 'Reenfileirando...' : 'Reenfileirar'}
            </Button>
          )}
          <Button
            aria-label={expanded ? 'Recolher detalhes' : 'Expandir detalhes'}
            aria-expanded={expanded}
            variant="ghost"
            size="icon"
            className="h-8 w-8"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 border-t bg-muted/30 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
          {wh.error_message && (
            <div className="p-3 rounded bg-destructive/10 border border-destructive/20">
              <p className="text-xs font-bold text-destructive flex items-center gap-2">
                <XCircle className="h-3 w-3" /> ERRO DE PROCESSAMENTO
              </p>
              <p className="text-xs text-destructive mt-1 font-mono">{wh.error_message}</p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <Braces className="h-3 w-3" /> Payload Real (RAW JSON)
            </p>
            <ScrollArea className="h-48 w-full rounded border bg-black/90 p-3">
              <pre className="text-[11px] font-mono text-emerald-400">
                {JSON.stringify(wh.payload, null, 2)}
              </pre>
            </ScrollArea>
          </div>

          <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-2 border-t border-border/50">
            <span>ID externo: {wh.external_id || 'N/A'}</span>
            <span>
              {wh.next_retry_at
                ? `Próxima tentativa: ${formatDateTime(wh.next_retry_at)}`
                : wh.last_error_at
                  ? `Último erro: ${formatDateTime(wh.last_error_at)}`
                  : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
