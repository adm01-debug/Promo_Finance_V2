import { useQuery } from '@tanstack/react-query';
import { PackageMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency, formatDate } from '@/lib/formatters';

const DIAS = 90;

/** Compras que fecharam por menos: com menos peças, com desconto de ocorrência, ou os dois. */
export function ComprasEncerradasCard() {
  const {
    data = [],
    isError,
    refetch,
  } = useQuery({
    queryKey: ['compras-encerradas'],
    queryFn: async () => {
      const desde = new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();
      const { data: ajustes, error } = await supabase
        .from('compras_ajustes')
        .select('*')
        .gte('atualizado_em', desde)
        .order('atualizado_em', { ascending: false });
      if (error) throw error;
      if (!ajustes?.length) return [];
      const { data: encerradas, error: erro } = await supabase
        .from('compras_encerradas')
        .select('supply_pedido_compra_id, quantidade_total, quantidade_final, motivo, encerrada_em')
        .in(
          'supply_pedido_compra_id',
          ajustes.map((a) => a.supply_pedido_compra_id)
        );
      if (erro) throw erro;
      const porCompra = new Map((encerradas ?? []).map((e) => [e.supply_pedido_compra_id, e]));
      // Desconto que foi retirado deixa a compra pelo valor cheio: não há o que mostrar.
      return ajustes
        .filter(
          (a) =>
            a.valor_a_pagar < a.valor_total || a.valor_a_recuperar > 0 || a.valor_a_completar > 0
        )
        .map((a) => ({
          ...a,
          encerrada: porCompra.get(a.supply_pedido_compra_id) ?? null,
        }));
    },
  });
  if (!isError && data.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackageMinus className="h-5 w-5" /> Compras que fecharam por menos
        </CardTitle>
        <CardDescription>
          Últimos {DIAS} dias. Aqui se paga só o que foi aceito, já com o desconto combinado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isError && (
          <div className="flex items-center gap-3 text-sm text-destructive">
            Não foi possível ler as compras encerradas.
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {data.map((c) => (
          <div key={c.supply_pedido_compra_id} className="rounded-lg border p-3 text-sm">
            <p className="font-medium">
              {c.compra_numero ?? 'Compra'}
              {c.encerrada
                ? `: ${c.encerrada.quantidade_final} de ${c.encerrada.quantidade_total} peças, em ${formatDate(c.encerrada.encerrada_em)}`
                : `, em ${formatDate(c.atualizado_em)}`}
            </p>
            {c.encerrada && <p className="text-muted-foreground">{c.encerrada.motivo}</p>}
            <p>
              A pagar {formatCurrency(c.valor_a_pagar)} de {formatCurrency(c.valor_total)}.
              {c.valor_faltante > 0 && ` Diferença: ${formatCurrency(c.valor_faltante)}.`}
              {c.valor_abatido > 0 &&
                ` Desconto da ocorrência: ${formatCurrency(c.valor_abatido)}.`}
            </p>
            {c.valor_a_recuperar > 0 && (
              <p className="font-medium text-destructive">
                Já saiu a mais: {formatCurrency(c.valor_a_recuperar)} a recuperar do fornecedor.
              </p>
            )}
            {c.valor_a_completar > 0 && (
              <p className="font-medium text-destructive">
                O desconto diminuiu depois do pagamento: faltam{' '}
                {formatCurrency(c.valor_a_completar)} para o fornecedor.
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
