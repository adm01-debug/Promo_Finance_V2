/**
 * Reprocessamento de webhooks que falharam (`public.webhooks_log`).
 *
 * A edge function `webhook-replay` existe em produção, é admin-only e aceita
 * replay por ID ou em lote por origem/status (supabase/functions/webhook-replay/
 * index.ts:1 e :58-76) — e nenhum arquivo de `src/` a invocava. O que havia na
 * tela era só leitura: `WebhookConfigPanel` lista os 10 últimos registros de
 * `webhooks_log` sem filtro de status nem ação, e `WebhookDlqPanel` cobre a
 * outra fila (`webhook_dlq`, o que já esgotou as tentativas), reprocessando um
 * por um pela RPC `reprocess_dlq`.
 *
 * Resultado prático da lacuna: webhook de cobrança (Asaas) ou de pedido
 * (Bling/Bitrix) que fica em `failed`/`retrying` só sairia dali pelo cron do
 * `webhook-retry-worker` — e, esgotadas as tentativas, só depois de cair na DLQ.
 * Não havia como ver a fila por origem nem forçar a reentrega depois de
 * corrigir a causa (token trocado, endpoint fora do ar).
 *
 * `webhook-retry-worker` continua sem tela de propósito: ele exige chamada
 * interna (`exigirChamadaInterna`) e é acionado pelo pg_cron e pelo próprio
 * `webhook-replay` ao final do replay (index.ts:91-99).
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Inbox, RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { WebhookEventsPanel } from '@/components/integracoes/WebhookEventsPanel';
import { invokeEdge } from '@/lib/edge-function-error';
import { cn } from '@/lib/utils';

/** Status que o `webhook-replay` aceita reenfileirar (index.ts:66). */
const STATUS_REPLAYAVEIS = ['failed', 'dead', 'retrying'] as const;

const STATUS_LABEL: Record<string, string> = {
  failed: 'Falhou',
  dead: 'Desistiu',
  retrying: 'Tentando de novo',
};

const LIMITE_LISTA = 50;
/** Teto do próprio contrato da função (`limit: z.number().max(500)`). */
const LIMITE_LOTE = 500;

interface LinhaWebhook {
  id: string;
  source: string | null;
  event_type: string | null;
  status: string | null;
  attempts: number | null;
  max_attempts: number | null;
  error_message: string | null;
  external_id: string | null;
  last_error_at: string | null;
  next_retry_at: string | null;
  created_at: string;
}

interface RespostaReplay {
  replayed: number;
  results?: Array<{ id: string; ok: boolean; error?: string }>;
}

/**
 * `supabase.from(...)` rejeita com PostgrestError — `{ message }`, não `Error`.
 * Checar só `instanceof Error` esconderia o motivo real (ex.: "permission
 * denied for table webhooks_log") atrás de um texto genérico.
 */
function mensagemDeErro(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return 'Não foi possível ler a fila de webhooks.';
}

function dataCurta(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Aba "Reprocessar": fila de falhas (`webhooks_log`) + visualizador dos eventos
 * recebidos (`webhook_events`, só admin global — ver WebhookEventsPanel).
 */
export function WebhookReplayPanel() {
  return (
    <div className="space-y-6">
      <FilaFalhasWebhook />
      <WebhookEventsPanel />
    </div>
  );
}

function FilaFalhasWebhook() {
  // `webhook-replay` valida `has_role(auth.uid(), 'admin')` e devolve 403 para
  // qualquer outro papel (index.ts:45-50) — o mesmo papel GLOBAL que a RLS de
  // `webhooks_log` usa. `role` do AuthProvider é o papel global; `isAdmin`
  // considera o papel da empresa e erraria nos dois sentidos (mesmo cuidado
  // documentado em WebhookDlqPanel.tsx).
  const { role } = useAuth();
  const podeReprocessar = role === 'admin';

  const [origem, setOrigem] = useState<string>('todas');
  const [status, setStatus] = useState<string>('todos');
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [confirmacao, setConfirmacao] = useState<null | { tipo: 'selecao' | 'lote'; qtd: number }>(
    null
  );

  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['webhooks-log-replayaveis', origem, status],
    queryFn: async () => {
      let q = supabase
        .from('webhooks_log')
        .select(
          'id, source, event_type, status, attempts, max_attempts, error_message, external_id, last_error_at, next_retry_at, created_at',
          { count: 'exact' }
        )
        .in('status', status === 'todos' ? [...STATUS_REPLAYAVEIS] : [status])
        // `nullsFirst: false` porque evento que nunca chegou a errar tem
        // `last_error_at` nulo e apareceria no topo, empurrando a falha recente.
        .order('last_error_at', { ascending: false, nullsFirst: false })
        // `id` como desempate: sem ordem única, linhas de mesmo instante
        // alternam de página a página.
        .order('id')
        .limit(LIMITE_LISTA);
      if (origem !== 'todas') q = q.eq('source', origem);
      const { data, error, count } = await q;
      if (error) throw error;
      return { linhas: (data ?? []) as LinhaWebhook[], total: count ?? 0 };
    },
    enabled: podeReprocessar,
    staleTime: 30_000,
  });

  // `useMemo` e não `?? []`: o array literal muda de identidade em todo render
  // e invalidaria os dois `useMemo` abaixo (regra react-hooks/exhaustive-deps).
  const linhas = useMemo(() => data?.linhas ?? [], [data]);
  const total = data?.total ?? 0;

  // Opções de origem vêm do que está de fato na fila: lista fixa mentiria
  // ("Bling" sem nenhum evento) e esconderia uma origem nova.
  const origens = useMemo(() => {
    const vistas = new Set<string>();
    for (const l of linhas) if (l.source) vistas.add(l.source);
    return [...vistas].sort();
  }, [linhas]);

  const porStatus = useMemo(() => {
    const contagem: Record<string, number> = {};
    for (const l of linhas) {
      const s = l.status ?? 'desconhecido';
      contagem[s] = (contagem[s] ?? 0) + 1;
    }
    return contagem;
  }, [linhas]);

  const replay = useMutation({
    mutationFn: async (alvo: { tipo: 'selecao' | 'lote' }) => {
      if (alvo.tipo === 'selecao') {
        return invokeEdge<RespostaReplay>('webhook-replay', { ids: [...selecionados] });
      }
      // Lote: a função resolve os IDs no servidor pelo mesmo filtro da tela.
      const corpo: Record<string, unknown> = { limit: Math.min(total || LIMITE_LOTE, LIMITE_LOTE) };
      if (origem !== 'todas') corpo.source = origem;
      if (status !== 'todos') corpo.status = status;
      return invokeEdge<RespostaReplay>('webhook-replay', corpo);
    },
    onSuccess: (resposta) => {
      const falhas = (resposta?.results ?? []).filter((r) => !r.ok);
      const reenfileirados = resposta?.replayed ?? 0;
      if (reenfileirados === 0 && falhas.length === 0) {
        toast.info('Nenhum webhook elegível encontrado para este filtro.');
      } else if (falhas.length > 0) {
        toast.warning(
          `${reenfileirados} reenfileirado(s); ${falhas.length} recusado(s): ${falhas[0].error ?? 'motivo não informado'}`
        );
      } else {
        toast.success(`${reenfileirados} webhook(s) reenfileirado(s) para reprocessamento.`);
      }
      setSelecionados(new Set());
      queryClient.invalidateQueries({ queryKey: ['webhooks-log-replayaveis'] });
      // A DLQ e o extrato leem as mesmas falhas por outro ângulo.
      queryClient.invalidateQueries({ queryKey: ['webhook-dlq-abertos'] });
    },
    onError: (erro: unknown) => {
      toast.error(mensagemDeErro(erro));
    },
  });

  function alternar(id: string) {
    setSelecionados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  }

  const todosVisiveisMarcados = linhas.length > 0 && linhas.every((l) => selecionados.has(l.id));

  if (!podeReprocessar) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="h-4 w-4 text-primary" /> Reprocessar webhooks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-muted-foreground">
            <ShieldAlert className="h-4 w-4 shrink-0 text-warning" />
            {/* Mensagem explícita em vez de lista vazia: a RLS de `webhooks_log`
                filtra as linhas e devolve sucesso, então sem este aviso um
                usuário comum veria "fila vazia" com a fila cheia. */}
            Reprocessar webhook reentrega evento financeiro real, então é restrito a administradores
            globais. Peça a um administrador para abrir esta aba.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="h-4 w-4 text-primary" /> Reprocessar webhooks
            {total > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                {total} na fila
              </Badge>
            )}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="gap-1.5"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')} />
            Atualizar
          </Button>
        </div>
        <CardDescription className="text-xs">
          Eventos de integração que falharam e podem ser reentregues. Reprocessar reexecuta a baixa,
          a cobrança ou o pedido original — é idempotente, mas dispara efeito real.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={origem} onValueChange={setOrigem}>
            <SelectTrigger className="h-8 w-[180px] text-xs" aria-label="Filtrar por origem">
              <SelectValue placeholder="Origem" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as origens</SelectItem>
              {origens.map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-8 w-[180px] text-xs" aria-label="Filtrar por status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              {STATUS_REPLAYAVEIS.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {Object.entries(porStatus).map(([s, n]) => (
            <Badge key={s} variant="outline" className="text-[10px]">
              {STATUS_LABEL[s] ?? s}: {n}
            </Badge>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold">Não foi possível ler a fila.</p>
              <p className="text-muted-foreground">{mensagemDeErro(error)}</p>
            </div>
          </div>
        ) : linhas.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <Inbox className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50">
              Nenhum webhook em falha
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <Checkbox
                checked={todosVisiveisMarcados}
                indeterminate={selecionados.size > 0 && !todosVisiveisMarcados}
                onChange={() =>
                  setSelecionados(
                    todosVisiveisMarcados ? new Set() : new Set(linhas.map((l) => l.id))
                  )
                }
                label={
                  <span className="text-xs">
                    Selecionar os {linhas.length} desta página
                    {total > linhas.length && ` (de ${total})`}
                  </span>
                }
              />
              <span className="text-[10px] text-muted-foreground">
                {selecionados.size > 0 ? `${selecionados.size} selecionado(s)` : ''}
              </span>
            </div>

            <ul className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
              {linhas.map((l) => (
                <li
                  key={l.id}
                  className="flex items-start gap-3 rounded-lg border border-line bg-card/40 p-3"
                >
                  <Checkbox
                    checked={selecionados.has(l.id)}
                    onChange={() => alternar(l.id)}
                    aria-label={`Selecionar webhook ${l.event_type ?? l.id}`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {l.source ?? 'origem desconhecida'}
                      </Badge>
                      <span className="truncate text-xs font-semibold">
                        {l.event_type ?? 'evento sem tipo'}
                      </span>
                      <Badge
                        variant={l.status === 'retrying' ? 'outline' : 'destructive'}
                        className="text-[10px]"
                      >
                        {STATUS_LABEL[l.status ?? ''] ?? l.status ?? '—'}
                      </Badge>
                    </div>
                    {l.error_message && (
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {l.error_message}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground/70">
                      tentativas {l.attempts ?? 0}
                      {l.max_attempts ? `/${l.max_attempts}` : ''} · último erro{' '}
                      {dataCurta(l.last_error_at)}
                      {l.next_retry_at && ` · próxima tentativa ${dataCurta(l.next_retry_at)}`}
                      {l.external_id && ` · ref ${l.external_id}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <Button
            size="sm"
            disabled={selecionados.size === 0 || replay.isPending}
            onClick={() => setConfirmacao({ tipo: 'selecao', qtd: selecionados.size })}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reprocessar selecionados
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={total === 0 || replay.isPending}
            onClick={() => setConfirmacao({ tipo: 'lote', qtd: Math.min(total, LIMITE_LOTE) })}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reprocessar o filtro atual
          </Button>
          {total > LIMITE_LOTE && (
            <span className="text-[10px] text-muted-foreground">
              O lote processa até {LIMITE_LOTE} por vez — repita para esvaziar a fila.
            </span>
          )}
        </div>
      </CardContent>

      <AlertDialog open={confirmacao !== null} onOpenChange={(o) => !o && setConfirmacao(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reprocessar {confirmacao?.qtd ?? 0} webhook(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              Cada evento é reentregue à integração de origem e reexecuta a operação original
              (baixa, cobrança, pedido). O processamento é idempotente, mas o efeito é real e não há
              como desfazer pela tela.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmacao) replay.mutate({ tipo: confirmacao.tipo });
                setConfirmacao(null);
              }}
            >
              Reprocessar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
