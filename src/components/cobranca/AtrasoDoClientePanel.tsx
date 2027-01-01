import { useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { AlertTriangle, Ban, Loader2, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useExcecoesDeVenda,
  useLiberarExcecao,
  useRecalcularAtraso,
  useRevogarExcecao,
  useSituacaoCredito,
} from '@/hooks/useAtrasoCliente';
import {
  CONDICAO_LEGIVEL,
  excecaoValeAgora,
  excecaoVencida,
  type SituacaoCredito,
  type VendaExcecao,
} from '@/lib/atrasoCliente';
import { formatCurrency, formatDate } from '@/lib/formatters';

const corDaFaixa: Record<number, string> = {
  1: 'bg-warning/10 text-warning',
  15: 'bg-warning/10 text-warning',
  30: 'bg-destructive/10 text-destructive',
  45: 'bg-destructive/15 text-destructive',
};

export function AtrasoDoClientePanel() {
  const { currentEmpresaId } = useAuth();
  const { data: situacoes, isLoading } = useSituacaoCredito(currentEmpresaId ?? undefined);
  const { data: excecoes, isLoading: loadingExcecoes } = useExcecoesDeVenda(
    currentEmpresaId ?? undefined
  );
  const liberar = useLiberarExcecao();
  const revogar = useRevogarExcecao();
  const recalcular = useRecalcularAtraso();

  const [alvo, setAlvo] = useState<SituacaoCredito | null>(null);
  const [revogando, setRevogando] = useState<VendaExcecao | null>(null);
  const [justificativa, setJustificativa] = useState('');
  const [validade, setValidade] = useState('1');
  const [motivo, setMotivo] = useState('');

  const liberacoesValidas = useMemo(
    () => (excecoes ?? []).filter((e) => excecaoValeAgora(e)),
    [excecoes]
  );
  const pedidosLiberados = useMemo(
    () => new Set(liberacoesValidas.map((e) => `${e.cliente_id ?? ''}|${e.pedido_numero}`)),
    [liberacoesValidas]
  );

  const abrirLiberacao = (linha: SituacaoCredito) => {
    setAlvo(linha);
    setJustificativa('');
    setValidade('1');
  };

  const confirmarLiberacao = () => {
    if (!alvo) return;
    const dias = Number.parseInt(validade, 10);
    liberar.mutate(
      {
        clienteId: alvo.cliente_id,
        pedidoNumero: alvo.pedido_numero,
        justificativa: justificativa.trim(),
        validadeDias: Number.isFinite(dias) ? dias : 0,
      },
      {
        onSuccess: (data) => {
          // Com 45 dias a primeira assinatura nao libera: o dialogo fica aberto
          // para a segunda pessoa (o dono) assinar. Fechar so quando valer.
          if (data?.assinou_dono || !data?.precisa_do_dono) setAlvo(null);
          else setJustificativa('');
        },
      }
    );
  };

  const confirmarRevogacao = () => {
    if (!revogando) return;
    revogar.mutate(
      { excecaoId: revogando.id, motivo: motivo.trim() },
      {
        onSuccess: () => {
          setRevogando(null);
          setMotivo('');
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Atraso do cliente na venda</h3>
          <p className="text-sm text-muted-foreground">
            1 dia avisa o vendedor; 15 paga antes de entregar; 30 paga tudo antes de produzir; 45
            nenhum pedido novo sem acordo - e a excecao exige a Diretoria Financeira e o dono.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => recalcular.mutate(currentEmpresaId ?? undefined)}
          disabled={recalcular.isPending || !currentEmpresaId}
        >
          {recalcular.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Recalcular agora
        </Button>
      </div>

      <Tabs defaultValue="atrasos">
        <TabsList>
          <TabsTrigger value="atrasos">Pedidos em atraso</TabsTrigger>
          <TabsTrigger value="liberacoes">Liberacoes ({liberacoesValidas.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="atrasos" className="space-y-3">
          {isLoading && (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}
          {!isLoading && (situacoes ?? []).length === 0 && (
            <div className="rounded-xl border border-line-2 p-8 text-center text-sm text-muted-foreground">
              Nenhum cliente em atraso com titulo em aberto.
            </div>
          )}
          {!isLoading &&
            (situacoes ?? []).map((linha) => {
              const liberado = pedidosLiberados.has(`${linha.cliente_id}|${linha.pedido_numero}`);
              return (
                <div
                  key={linha.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-2 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{linha.cliente_nome}</span>
                      <Badge variant="outline">Pedido {linha.pedido_numero}</Badge>
                      <Badge className={corDaFaixa[linha.faixa] ?? ''}>
                        {linha.dias_atraso ?? 0} dia(s) de atraso
                      </Badge>
                      {linha.vendedor_avisar && (
                        <Badge variant="secondary">Avisar o vendedor</Badge>
                      )}
                      {liberado ? (
                        <Badge className="bg-success/10 text-success">
                          <ShieldCheck className="mr-1 h-3 w-3" /> Liberado
                        </Badge>
                      ) : (
                        <Badge className="bg-destructive/10 text-destructive">
                          <Ban className="mr-1 h-3 w-3" /> Travado
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {CONDICAO_LEGIVEL[linha.condicao] ?? linha.condicao} · saldo{' '}
                      {formatCurrency(Number(linha.saldo_devedor ?? 0))} em{' '}
                      {linha.qtd_titulos_abertos ?? 0} titulo(s) · vencido desde{' '}
                      {formatDate(linha.vencimento_mais_antigo)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!liberado && (
                      <Button size="sm" onClick={() => abrirLiberacao(linha)}>
                        <UserCheck className="mr-2 h-4 w-4" /> Liberar venda
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
        </TabsContent>

        <TabsContent value="liberacoes" className="space-y-3">
          {loadingExcecoes && <Skeleton className="h-16 w-full" />}
          {!loadingExcecoes && (excecoes ?? []).length === 0 && (
            <div className="rounded-xl border border-line-2 p-8 text-center text-sm text-muted-foreground">
              Nenhuma liberacao registrada.
            </div>
          )}
          {!loadingExcecoes &&
            (excecoes ?? []).map((e) => {
              const vencida = excecaoVencida(e.validade_ate);
              const faltaDono = e.precisa_de_dono && !e.dono_liberou;
              return (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-2 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{e.cliente_nome}</span>
                      <Badge variant="outline">Pedido {e.pedido_numero}</Badge>
                      <Badge variant="outline">{e.faixa} dias</Badge>
                      {vencida && (
                        <Badge className="bg-muted text-muted-foreground">
                          <AlertTriangle className="mr-1 h-3 w-3" /> Vencida
                        </Badge>
                      )}
                      {faltaDono && (
                        <Badge className="bg-warning/10 text-warning">
                          <AlertTriangle className="mr-1 h-3 w-3" /> Falta a assinatura do dono
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {e.justificativa} · vale ate {formatDate(e.validade_ate)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setRevogando(e)}>
                    <Ban className="mr-2 h-4 w-4" /> Revogar
                  </Button>
                </div>
              );
            })}
        </TabsContent>
      </Tabs>

      <Dialog open={!!alvo} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Liberar venda do pedido {alvo?.pedido_numero}</DialogTitle>
            <DialogDescription>
              {alvo?.cliente_nome} esta com {alvo?.dias_atraso ?? 0} dia(s) de atraso. A liberacao
              vale para este pedido e por tempo limitado; a mesma pessoa nao assina duas vezes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="e723-justificativa">Justificativa</Label>
              <Textarea
                id="e723-justificativa"
                value={justificativa}
                onChange={(ev) => setJustificativa(ev.target.value)}
                placeholder="Ex.: cliente prometeu o saldo e assinou o acordo"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="e723-validade">Validade em dias (1 a 30)</Label>
              <Input
                id="e723-validade"
                type="number"
                min={1}
                max={30}
                value={validade}
                onChange={(ev) => setValidade(ev.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAlvo(null)}>
              Cancelar
            </Button>
            <Button
              onClick={confirmarLiberacao}
              disabled={liberar.isPending || justificativa.trim().length === 0}
            >
              {liberar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Liberar venda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!revogando} onOpenChange={(aberto) => !aberto && setRevogando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revogar liberacao do pedido {revogando?.pedido_numero}</DialogTitle>
            <DialogDescription>
              O pedido volta a ficar travado assim que a liberacao for revogada. O motivo fica na
              trilha.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="e723-motivo">Motivo</Label>
            <Textarea
              id="e723-motivo"
              value={motivo}
              onChange={(ev) => setMotivo(ev.target.value)}
              placeholder="Ex.: cliente nao cumpriu o acordo"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevogando(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmarRevogacao}
              disabled={revogar.isPending || !motivo.trim()}
            >
              {revogar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Revogar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
