import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCriarSolicitacaoAprovacao } from '@/hooks/useAprovacoes';
import { useDebounce } from '@/hooks/useDebounce';
import {
  useAnularDevolucao,
  useDevolucoesSinal,
  useRegistrarDevolucao,
  useTitulosRecebidos,
  type DevolucaoSinal,
} from '@/hooks/useDevolucoesSinal';
import { formatCurrency, todayISOLocal } from '@/lib/formatters';

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

const STATUS: Record<string, string> = {
  pendente: 'A devolver',
  devolvida: 'Devolvida',
  anulada: 'Anulada',
};

const ACAO: Record<string, string> = {
  registrada: 'Registrada',
  devolvida: 'Devolvida ao cliente',
  pagamento_desfeito: 'Pagamento desfeito',
  anulada: 'Anulada',
};

type Alvo =
  | { tipo: 'registrar'; id: string; titulo: string }
  | { tipo: 'anular'; id: string; titulo: string };

export function DevolucoesSinalPanel() {
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca, 300);
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const titulos = useTitulosRecebidos(termo);
  const devolucoes = useDevolucoesSinal();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registrar cancelamento com sinal pago</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="devolucao-busca">Número do pedido ou cliente</Label>
            <Input
              id="devolucao-busca"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Digite ao menos 2 letras ou números"
            />
          </div>
          {titulos.isError && (
            <p className="text-sm text-destructive">
              Não foi possível buscar os títulos recebidos.
            </p>
          )}
          {titulos.isFetching && <Skeleton className="h-10" />}
          {titulos.data?.length === 0 && !titulos.isFetching && (
            <p className="text-sm text-muted-foreground">
              Nenhum título recebido com essa busca. Só aparece o que já teve pagamento do cliente.
            </p>
          )}
          {titulos.data?.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
            >
              <span>
                {t.pedido_numero ? `Pedido ${t.pedido_numero}` : 'Sem número de pedido'} ·{' '}
                {t.cliente_nome ?? t.descricao} · recebido{' '}
                {formatCurrency(t.valor_recebido || (t.status === 'parcial' ? 0 : t.valor))}
              </span>
              <Button
                size="sm"
                onClick={() =>
                  setAlvo({
                    tipo: 'registrar',
                    id: t.id,
                    titulo: t.pedido_numero ? `Pedido ${t.pedido_numero}` : t.descricao,
                  })
                }
              >
                Devolver tudo
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {devolucoes.isLoading && <Skeleton className="h-32 rounded-xl" />}
      {devolucoes.isError && (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">
            Não foi possível carregar as devoluções.
          </CardContent>
        </Card>
      )}
      {devolucoes.data?.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma devolução de sinal registrada.
          </CardContent>
        </Card>
      )}
      {devolucoes.data?.map((d) => (
        <DevolucaoCard
          key={d.id}
          devolucao={d}
          onAprovacaoPedida={() => void devolucoes.refetch()}
          onAnular={() =>
            setAlvo({
              tipo: 'anular',
              id: d.id,
              titulo: d.pedido_numero ? `Pedido ${d.pedido_numero}` : (d.cliente_nome ?? ''),
            })
          }
        />
      ))}

      {alvo && <DialogoDevolucao alvo={alvo} onFechar={() => setAlvo(null)} />}
    </div>
  );
}

function DevolucaoCard({
  devolucao: d,
  onAprovacaoPedida,
  onAnular,
}: {
  devolucao: DevolucaoSinal;
  onAprovacaoPedida: () => void;
  onAnular: () => void;
}) {
  const pedirAprovacao = useCriarSolicitacaoAprovacao();
  const pendente = d.status === 'pendente';
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <CardTitle className="text-base">
          {d.cliente_nome}
          {d.pedido_numero ? ` · pedido ${d.pedido_numero}` : ''} · {formatCurrency(d.valor)}
        </CardTitle>
        <Badge variant={pendente ? 'destructive' : 'outline'}>{STATUS[d.status] ?? d.status}</Badge>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <ul className="space-y-1 text-xs text-muted-foreground">
          {[...d.historico]
            .sort((a, b) => a.criado_em.localeCompare(b.criado_em))
            .map((h) => (
              <li key={h.id}>
                {dataHora(h.criado_em)} · {ACAO[h.acao] ?? h.acao}
                {h.detalhe ? `: ${h.detalhe}` : ''}
              </li>
            ))}
        </ul>
        {pendente && (
          <div className="flex flex-wrap items-center gap-2">
            {d.aprovacao === 'pendente' && <Badge variant="outline">Aguardando aprovação</Badge>}
            {d.aprovacao === 'aprovado' && <Badge variant="outline">Aprovada para pagar</Badge>}
            {d.aprovacao !== 'pendente' && d.aprovacao !== 'aprovado' && (
              <Button
                size="sm"
                disabled={pedirAprovacao.isPending}
                onClick={() =>
                  pedirAprovacao.mutate(
                    {
                      contaPagarId: d.conta_pagar_id,
                      observacoes: `Devolução integral do sinal: ${d.motivo}`,
                    },
                    { onSuccess: onAprovacaoPedida }
                  )
                }
              >
                {d.aprovacao === 'rejeitado' ? 'Pedir aprovação de novo' : 'Pedir aprovação'}
              </Button>
            )}
            <Button size="sm" variant="outline" asChild>
              <Link to={`/contas-pagar?highlight=${d.conta_pagar_id}`}>Abrir a conta a pagar</Link>
            </Button>
            <Button size="sm" variant="outline" onClick={onAnular}>
              Registro errado: anular
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DialogoDevolucao({ alvo, onFechar }: { alvo: Alvo; onFechar: () => void }) {
  const registrar = useRegistrarDevolucao();
  const anular = useAnularDevolucao();
  const [motivo, setMotivo] = useState('');
  const [data, setData] = useState(todayISOLocal());
  const ocupado = registrar.isPending || anular.isPending;
  const registrando = alvo.tipo === 'registrar';

  const confirmar = () => {
    if (registrando) {
      registrar.mutate(
        { contaReceberId: alvo.id, motivo: motivo.trim(), dataPrevista: data },
        { onSuccess: onFechar }
      );
    } else {
      anular.mutate({ devolucaoId: alvo.id, motivo: motivo.trim() }, { onSuccess: onFechar });
    }
  };

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{registrando ? 'Devolver tudo ao cliente' : 'Anular registro'}</DialogTitle>
          <DialogDescription>
            {alvo.titulo}.{' '}
            {registrando
              ? 'O sistema soma tudo o que o cliente já pagou neste pedido e cria uma conta a pagar do valor integral. O pagamento segue a aprovação normal.'
              : 'Use só se o cancelamento foi registrado por engano. A trilha fica guardada.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {registrando && (
            <div className="space-y-1">
              <Label htmlFor="devolucao-data">Devolver até</Label>
              <Input
                id="devolucao-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="devolucao-motivo">Motivo (obrigatório)</Label>
            <Textarea
              id="devolucao-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={3}
              maxLength={2000}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={ocupado}>
            Voltar
          </Button>
          <Button
            onClick={confirmar}
            disabled={ocupado || !motivo.trim() || (registrando && !data)}
          >
            {registrando ? 'Registrar devolução' : 'Anular'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
