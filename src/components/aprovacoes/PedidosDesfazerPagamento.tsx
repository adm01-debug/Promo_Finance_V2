import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  useDecidirDesfazer,
  usePedidosDesfazer,
  type PedidoPendente,
} from '@/hooks/useDesfazerPagamento';
import { formatCurrency, formatDate } from '@/lib/formatters';

/** Pedidos para desfazer pagamento. Sem pedido, o cartão não aparece. */
export function PedidosDesfazerPagamento() {
  const { data = [], isError, refetch } = usePedidosDesfazer();
  if (!isError && data.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Undo2 className="h-5 w-5" /> Desfazer pagamento
        </CardTitle>
        <CardDescription>
          Quem pediu ou registrou o pagamento não confirma. Vale a mesma alçada de pagar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isError && (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler os pedidos.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {data.map((p) => (
          <Pedido key={p.id} pedido={p} />
        ))}
      </CardContent>
    </Card>
  );
}

function Pedido({ pedido: p }: { pedido: PedidoPendente }) {
  const { user } = useAuth();
  const decidir = useDecidirDesfazer();
  const [confirmando, setConfirmando] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const meu = user?.id === p.pedido_por;

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <p className="font-medium">
        {formatCurrency(p.valor)} ·{' '}
        {p.conta?.fornecedor_nome || p.conta?.descricao || 'Conta a pagar'}
      </p>
      <p className="text-sm text-muted-foreground">
        {p.quem}, em {formatDate(p.pedido_em)}: {p.motivo}
      </p>
      {meu ? (
        <Button
          size="sm"
          variant="outline"
          disabled={decidir.isPending}
          onClick={() => decidir.mutate({ pedidoId: p.id, confirmar: false })}
        >
          Cancelar meu pedido
        </Button>
      ) : recusando ? (
        <div className="flex gap-2">
          <Input
            aria-label="Motivo da recusa"
            placeholder="Motivo da recusa"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <Button
            size="sm"
            disabled={motivo.trim().length < 5 || decidir.isPending}
            onClick={() =>
              decidir.mutate({ pedidoId: p.id, confirmar: false, motivo: motivo.trim() })
            }
          >
            Recusar
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" disabled={decidir.isPending} onClick={() => setConfirmando(true)}>
            Desfazer
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRecusando(true)}>
            Recusar
          </Button>
        </div>
      )}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desfazer o pagamento de {formatCurrency(p.valor)}?</AlertDialogTitle>
            <AlertDialogDescription>
              O pagamento continua no caixa com um lançamento contrário ao lado. A conta volta a
              ficar em aberto e pede nova aprovação. Confirme só se o dinheiro não saiu.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => decidir.mutate({ pedidoId: p.id, confirmar: true })}>
              Sim, desfazer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
