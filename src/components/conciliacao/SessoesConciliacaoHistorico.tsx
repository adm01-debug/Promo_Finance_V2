import { useState } from 'react';
import { History, Landmark, Undo2, User } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useAuth } from '@/hooks/useAuth';
import { useConciliacao } from '@/hooks/useConciliacao';
import {
  useConciliadasDaSessao,
  useSessoesConciliacao,
  type SessaoConciliacaoView,
  type TransacaoDaSessaoRow,
} from '@/hooks/useSessoesConciliacao';
import {
  podeDesfazerConciliacao,
  resumirConciliadasDaSessao,
  rotuloStatusSessao,
} from '@/lib/conciliacao/sessoes';
import { formatCurrency, formatDate } from '@/lib/formatters';

function variantePorStatus(status: string): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'finalizada') return 'default';
  if (status === 'cancelada') return 'destructive';
  return 'outline';
}

function periodoTexto(s: SessaoConciliacaoView): string {
  if (!s.periodo_inicio || !s.periodo_fim) return 'Período não informado';
  return `${formatDate(s.periodo_inicio)} → ${formatDate(s.periodo_fim)}`;
}

function DetalheSessaoDialog({
  sessao,
  onClose,
}: {
  sessao: SessaoConciliacaoView | null;
  onClose: () => void;
}) {
  const { currentEmpresaId } = useAuth();
  const { desfazerConciliacao } = useConciliacao();
  const { data, isLoading, error } = useConciliadasDaSessao(sessao, currentEmpresaId);
  const [alvo, setAlvo] = useState<TransacaoDaSessaoRow | null>(null);

  const conciliadas = data ?? [];
  const resumo = resumirConciliadasDaSessao(conciliadas);
  const semPeriodo = !!sessao && (!sessao.conta_bancaria_id || !sessao.periodo_inicio);

  const confirmarDesfazer = async () => {
    if (!alvo) return;
    try {
      await desfazerConciliacao.mutateAsync(alvo.id);
    } catch {
      // O toast de erro já é exibido pelo onError da mutation.
    } finally {
      setAlvo(null);
    }
  };

  return (
    <>
      <Dialog open={!!sessao} onOpenChange={(aberto) => !aberto && onClose()}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Sessão de conciliação</DialogTitle>
            <DialogDescription>
              {sessao
                ? `${periodoTexto(sessao)} · ${sessao.conta_rotulo ?? 'Conta não informada'}`
                : ''}
            </DialogDescription>
          </DialogHeader>

          {sessao && (
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <Badge variant={variantePorStatus(sessao.status)}>
                  {rotuloStatusSessao(sessao.status)}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total registrado</p>
                <p className="font-medium">{sessao.total_conciliados} conciliadas</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Conciliadas no período</p>
                <p className="font-medium">
                  {resumo.quantidade} · {formatCurrency(resumo.valorTotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Usuário</p>
                <p className="font-medium">{sessao.usuario_nome ?? 'Não identificado'}</p>
              </div>
            </div>
          )}

          {semPeriodo ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Esta sessão não tem conta bancária e período definidos; não há como listar as
              conciliações.
            </p>
          ) : isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : error ? (
            <p className="py-6 text-center text-sm text-destructive">
              Não foi possível carregar as conciliações desta sessão.
            </p>
          ) : conciliadas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhuma transação conciliada nesta conta dentro do período da sessão.
            </p>
          ) : (
            <div className="space-y-2">
              {conciliadas.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(t.data)}
                      {t.data_confirmacao
                        ? ` · confirmada em ${formatDate(t.data_confirmacao)}`
                        : ''}
                      {t.conciliacao_parcial ? ' · parcial' : ''}
                      {t.compensacao_valor
                        ? ` · ajuste ${formatCurrency(t.compensacao_valor)}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-medium">{formatCurrency(t.valor)}</span>
                    {podeDesfazerConciliacao(t) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        disabled={desfazerConciliacao.isPending}
                        onClick={() => setAlvo(t)}
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        Desfazer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!alvo} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desfazer esta conciliação?</AlertDialogTitle>
            <AlertDialogDescription>
              A transação “{alvo?.descricao}” ({alvo ? formatCurrency(alvo.valor) : ''}) volta a
              ficar pendente e o vínculo com a conta a pagar/receber é removido; o lançamento de
              caixa gerado pela conciliação é cancelado e o título é reaberto.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarDesfazer}>Desfazer conciliação</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function SessoesConciliacaoHistorico() {
  const { currentEmpresaId } = useAuth();
  const { data: sessoes, isLoading, error } = useSessoesConciliacao(currentEmpresaId);
  const [selecionada, setSelecionada] = useState<SessaoConciliacaoView | null>(null);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <div>
            <CardTitle>Histórico de sessões de conciliação</CardTitle>
            <CardDescription>
              Cada importação com conciliação em lote gera uma sessão. Abra uma sessão para ver as
              conciliações feitas e desfazer alguma.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : error ? (
          <p className="py-8 text-center text-sm text-destructive">
            Não foi possível carregar as sessões de conciliação.
          </p>
        ) : !sessoes || sessoes.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <History className="mx-auto mb-2 h-12 w-12 opacity-30" />
            <p>Nenhuma sessão de conciliação registrada</p>
          </div>
        ) : (
          <div className="max-h-[500px] space-y-2 overflow-y-auto">
            {sessoes.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelecionada(s)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{periodoTexto(s)}</p>
                  <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Landmark className="h-3 w-3" />
                      {s.conta_rotulo ?? 'Conta não informada'}
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {s.usuario_nome ?? 'Usuário não identificado'}
                    </span>
                    <span>{s.total_conciliados} conciliadas</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={variantePorStatus(s.status)}>
                    {rotuloStatusSessao(s.status)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{formatDate(s.created_at)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
      <DetalheSessaoDialog sessao={selecionada} onClose={() => setSelecionada(null)} />
    </Card>
  );
}
