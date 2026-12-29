import { ArrowRightLeft } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDecidirCancelamento, usePedidosCancelamento } from '@/hooks/useCancelarTransferencia';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { PedidoDeOutraPessoa } from './PedidoDeOutraPessoa';

/** Pedidos para cancelar transferência entre contas. Sem pedido, o cartão não aparece. */
export function PedidosCancelarTransferencia() {
  const { data = [], isError, refetch } = usePedidosCancelamento();
  const decidir = useDecidirCancelamento();
  if (!isError && data.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5" /> Cancelar transferência
        </CardTitle>
        <CardDescription>
          Quem pediu ou fez a transferência não confirma. Vale a mesma alçada de pagar.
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
          <PedidoDeOutraPessoa
            key={p.id}
            titulo={`${formatCurrency(p.valor)} · ${p.descricao}`}
            detalhe={`${p.quem}, em ${formatDate(p.pedido_em)}: ${p.motivo}`}
            pedidoPor={p.pedido_por}
            acao="Cancelar transferência"
            pergunta={`Cancelar a transferência de ${formatCurrency(p.valor)}?`}
            explicacao="Os lançamentos continuam no caixa, com o contrário ao lado, e o saldo das duas contas volta. Uma transferência cancelada não volta."
            sim="Sim, cancelar"
            ocupado={decidir.isPending}
            onDecidir={(confirmar, motivo) =>
              decidir.mutate({ pedidoId: p.id, confirmar, ...(motivo && { motivo }) })
            }
          />
        ))}
      </CardContent>
    </Card>
  );
}
