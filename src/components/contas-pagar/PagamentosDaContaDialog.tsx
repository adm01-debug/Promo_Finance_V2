import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  usePagamentosDaConta,
  usePedirDesfazer,
  type PagamentoDaConta,
} from '@/hooks/useDesfazerPagamento';
import { formatCurrency, formatDate } from '@/lib/formatters';

interface Props {
  conta: { id: string; descricao: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Pagamentos de uma conta e o pedido para desfazer um deles. */
export function PagamentosDaContaDialog({ conta, open, onOpenChange }: Props) {
  const { data = [], isPending, isError, refetch } = usePagamentosDaConta(conta.id, open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pagamentos da conta</DialogTitle>
          <DialogDescription>{conta.descricao}</DialogDescription>
        </DialogHeader>
        {isPending && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {isError && (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler os pagamentos.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {!isPending && !isError && data.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum pagamento lançado no caixa.</p>
        )}
        <ul className="space-y-3">
          {data.map((p) => (
            <Pagamento key={p.id} pagamento={p} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function Pagamento({ pagamento: p }: { pagamento: PagamentoDaConta }) {
  const pedir = usePedirDesfazer();
  const [escrevendo, setEscrevendo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const pendente = p.pedido?.status === 'pendente';

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-3">
        <span className={p.desfeito ? 'line-through opacity-60' : 'font-medium'}>
          {formatCurrency(p.valor)} em {formatDate(p.data)}
        </span>
        {p.desfeito && <Badge variant="outline">Desfeito</Badge>}
        {pendente && <Badge variant="outline">Aguardando confirmação</Badge>}
      </div>

      {p.contrario && (
        <p className="flex items-center gap-2 border-l-2 pl-3 text-sm text-muted-foreground">
          <ArrowLeftRight className="h-4 w-4 shrink-0" />
          Lançamento contrário: {formatCurrency(p.contrario.valor)} em{' '}
          {formatDate(p.contrario.data)}
        </p>
      )}
      {p.pedido && <p className="text-sm">Motivo do pedido: {p.pedido.motivo}</p>}
      {p.pedido?.status === 'recusado' && (
        <p className="text-sm text-destructive">Recusado: {p.pedido.motivo_decisao}</p>
      )}

      {!p.desfeito && !pendente && p.impedimento && (
        <p className="text-sm text-muted-foreground">
          Não se desfaz por aqui. {p.impedimento.motivo}{' '}
          {p.impedimento.rota && (
            <Link to={p.impedimento.rota} className="underline">
              Abrir
            </Link>
          )}
        </p>
      )}

      {!p.desfeito && !pendente && !p.impedimento && !escrevendo && (
        <Button size="sm" variant="outline" onClick={() => setEscrevendo(true)}>
          Pedir para desfazer
        </Button>
      )}
      {escrevendo && !pendente && (
        <div className="space-y-2">
          <Textarea
            aria-label="Motivo para desfazer"
            placeholder="Por que este pagamento precisa ser desfeito?"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Outra pessoa com alçada para este valor precisa confirmar. A conta volta a ficar em
            aberto e pede nova aprovação.
          </p>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEscrevendo(false)}>
              Voltar
            </Button>
            <Button
              size="sm"
              disabled={motivo.trim().length < 5 || pedir.isPending}
              onClick={() =>
                pedir.mutate(
                  { movimentacaoId: p.id, motivo: motivo.trim() },
                  { onSuccess: () => setEscrevendo(false) }
                )
              }
            >
              {pedir.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enviar pedido
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
