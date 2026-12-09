/**
 * Visualizador administrativo da fila genérica `public.webhook_events`.
 *
 * A tabela veio de integração anterior (coluna `lalamove_order_id`) e nenhuma
 * edge a consome: ela só era escrita pelo healthcheck. Aqui o admin lê os
 * eventos recebidos, filtra por tipo e situação, vê o payload (com segredos
 * mascarados) e marca como processado / reabre. Reabrir deixa a linha
 * pendente para quem for consumi-la; não dispara nenhum efeito por si só.
 *
 * Sem `empresa_id` na tabela: a RLS é por papel global, e a tela segue o mesmo
 * recorte do painel de falhas ao lado (admin global).
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Inbox,
  RefreshCw,
  RotateCcw,
  Webhook,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { cn } from '@/lib/utils';
import {
  ROTULO_SITUACAO,
  TIPO_TODOS,
  atualizacaoDeProcessamento,
  condicoesDoFiltro,
  formatarPayload,
  situacaoDoEvento,
  tiposDistintos,
  type AcaoProcessamento,
  type EventoWebhook,
  type FiltroEventos,
  type SituacaoFiltro,
} from '@/lib/webhooks/eventos';

const LIMITE = 100;
const CHAVE = ['webhook-events-admin'];

const SITUACOES: Array<{ valor: SituacaoFiltro; rotulo: string }> = [
  { valor: 'todos', rotulo: 'Todas as situações' },
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'processados', rotulo: 'Processados' },
  { valor: 'com_erro', rotulo: 'Com erro' },
];

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return 'Não foi possível concluir a operação.';
}

function dataCurta(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function WebhookEventsPanel() {
  // Papel GLOBAL: é o que a RLS de webhook_events verifica (has_role).
  const { role } = useAuth();
  const podeVer = role === 'admin';

  const [filtro, setFiltro] = useState<FiltroEventos>({ tipo: TIPO_TODOS, situacao: 'todos' });
  const [aberto, setAberto] = useState<EventoWebhook | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: [...CHAVE, filtro.tipo, filtro.situacao],
    queryFn: async () => {
      const c = condicoesDoFiltro(filtro);
      let q = supabase
        .from('webhook_events')
        .select(
          'id, event_type, lalamove_order_id, raw_payload, processed, processed_at, error_message, received_at',
          { count: 'exact' }
        )
        .order('received_at', { ascending: false })
        .order('id')
        .limit(LIMITE);
      if (c.tipo) q = q.eq('event_type', c.tipo);
      if (c.processed !== undefined) q = q.eq('processed', c.processed);
      if (c.comErro) q = q.not('error_message', 'is', null).eq('processed', false);
      const { data, error, count } = await q;
      if (error) throw error;
      return { linhas: (data ?? []) as EventoWebhook[], total: count ?? 0 };
    },
    enabled: podeVer,
    staleTime: 30_000,
  });

  const linhas = useMemo(() => data?.linhas ?? [], [data]);
  const total = data?.total ?? 0;

  // Tipos vêm do que existe na tabela (e do filtro ativo, para não sumir da lista).
  const tipos = useMemo(() => {
    const t = new Set(tiposDistintos(linhas));
    if (filtro.tipo !== TIPO_TODOS) t.add(filtro.tipo);
    return [...t].sort();
  }, [linhas, filtro.tipo]);

  const alterar = useMutation({
    mutationFn: async (v: { id: string; acao: AcaoProcessamento }) => {
      // `.select('id')`: a RLS devolve sucesso com 0 linhas quando nega o UPDATE.
      const { data, error } = await supabase
        .from('webhook_events')
        .update(atualizacaoDeProcessamento(v.acao))
        .eq('id', v.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Sem permissão para alterar este evento.');
      return v.acao;
    },
    onSuccess: (acao) => {
      toast.success(
        acao === 'processar' ? 'Evento marcado como processado.' : 'Evento reaberto como pendente.'
      );
      queryClient.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e: unknown) => toast.error(mensagemDeErro(e)),
  });

  if (!podeVer) return null;

  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Webhook className="h-4 w-4 text-primary" /> Eventos recebidos
            {total > 0 && (
              <Badge variant="outline" className="text-[10px]">
                {total} no filtro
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
          Fila genérica de eventos (<code>webhook_events</code>). “Reabrir” deixa o evento pendente
          para ser consumido de novo; “Marcar processado” encerra o evento sem reexecutar nada.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filtro.tipo} onValueChange={(tipo) => setFiltro({ ...filtro, tipo })}>
            <SelectTrigger className="h-8 w-[200px] text-xs" aria-label="Filtrar eventos por tipo">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TIPO_TODOS}>Todos os tipos</SelectItem>
              {tipos.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filtro.situacao}
            onValueChange={(v) => setFiltro({ ...filtro, situacao: v as SituacaoFiltro })}
          >
            <SelectTrigger
              className="h-8 w-[200px] text-xs"
              aria-label="Filtrar eventos por situação"
            >
              <SelectValue placeholder="Situação" />
            </SelectTrigger>
            <SelectContent>
              {SITUACOES.map((s) => (
                <SelectItem key={s.valor} value={s.valor}>
                  {s.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold">Não foi possível ler os eventos.</p>
              <p className="text-muted-foreground">{mensagemDeErro(error)}</p>
            </div>
          </div>
        ) : linhas.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <Inbox className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50">
              Nenhum evento neste filtro
            </p>
          </div>
        ) : (
          <ul className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {linhas.map((e) => {
              const situacao = situacaoDoEvento(e);
              return (
                <li
                  key={e.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-line bg-card/40 p-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold">{e.event_type}</span>
                      <Badge
                        variant={
                          situacao === 'com_erro'
                            ? 'destructive'
                            : situacao === 'processado'
                              ? 'success'
                              : 'outline'
                        }
                        className="text-[10px]"
                      >
                        {ROTULO_SITUACAO[situacao]}
                      </Badge>
                    </div>
                    {e.error_message && (
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {e.error_message}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground/70">
                      recebido {dataCurta(e.received_at)}
                      {e.processed_at && ` · processado ${dataCurta(e.processed_at)}`}
                      {e.lalamove_order_id && ` · pedido externo ${e.lalamove_order_id}`}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setAberto(e)}
                      aria-label={`Ver payload de ${e.event_type}`}
                    >
                      <Eye className="h-3.5 w-3.5" /> Payload
                    </Button>
                    {e.processed ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={alterar.isPending}
                        onClick={() => alterar.mutate({ id: e.id, acao: 'reabrir' })}
                        aria-label={`Reabrir evento ${e.event_type}`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reabrir
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={alterar.isPending}
                        onClick={() => alterar.mutate({ id: e.id, acao: 'processar' })}
                        aria-label={`Marcar evento ${e.event_type} como processado`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Marcar processado
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {total > LIMITE && (
          <p className="text-[10px] text-muted-foreground">
            Mostrando os {LIMITE} mais recentes de {total}. Use os filtros para refinar.
          </p>
        )}
      </CardContent>

      <Dialog open={aberto !== null} onOpenChange={(o) => !o && setAberto(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{aberto?.event_type}</DialogTitle>
            <DialogDescription>
              Recebido em {dataCurta(aberto?.received_at ?? null)}. Valores de chaves como token,
              senha ou authorization aparecem mascarados.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-[420px] overflow-auto rounded-lg bg-muted p-3 text-[11px]">
            {aberto ? formatarPayload(aberto.raw_payload) : ''}
          </pre>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
