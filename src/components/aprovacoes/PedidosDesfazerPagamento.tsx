import { Undo2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDecidirDesfazer, usePedidosDesfazer } from '@/hooks/useDesfazerPagamento';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { PedidoDeOutraPessoa } from './PedidoDeOutraPessoa';

/** Pedidos para desfazer pagamento. Sem pedido, o cartão não aparece. */
export function PedidosDesfazerPagamento() {
  const { data = [], isError, refetch } = usePedidosDesfazer();
  const decidir = useDecidirDesfazer();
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
          <PedidoDeOutraPessoa
            key={p.id}
            titulo={`${formatCurrency(p.valor)} · ${p.conta?.fornecedor_nome || p.conta?.descricao || 'Conta a pagar'}`}
            detalhe={`${p.quem}, em ${formatDate(p.pedido_em)}: ${p.motivo}`}
            pedidoPor={p.pedido_por}
            acao="Desfazer"
            pergunta={`Desfazer o pagamento de ${formatCurrency(p.valor)}?`}
            explicacao="O pagamento continua no caixa com um lançamento contrário ao lado. A conta volta a ficar em aberto e pede nova aprovação. Confirme só se o dinheiro não saiu."
            sim="Sim, desfazer"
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
