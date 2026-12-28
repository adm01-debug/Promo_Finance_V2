import { useQuery } from '@tanstack/react-query';
import { PackageMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency, formatDate } from '@/lib/formatters';

const DIAS = 90;

/** Compras que Compras encerrou com menos peças: o que se paga e a diferença. */
export function ComprasEncerradasCard() {
  const {
    data = [],
    isError,
    refetch,
  } = useQuery({
    queryKey: ['compras-encerradas'],
    queryFn: async () => {
      const desde = new Date(Date.now() - DIAS * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('compras_encerradas')
        .select('*')
        .not('aplicada_em', 'is', null)
        .gte('encerrada_em', desde)
        .order('encerrada_em', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  if (!isError && data.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackageMinus className="h-5 w-5" /> Compras encerradas com menos peças
        </CardTitle>
        <CardDescription>
          Últimos {DIAS} dias. Compras encerrou no Supply; aqui se paga só o que foi aceito.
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
              {c.compra_numero ?? 'Compra'}: {c.quantidade_final} de {c.quantidade_total} peças, em{' '}
              {formatDate(c.encerrada_em)}
            </p>
            <p className="text-muted-foreground">{c.motivo}</p>
            <p>
              A pagar {formatCurrency(c.valor_a_pagar ?? 0)} de {formatCurrency(c.valor_total ?? 0)}
              . Diferença: {formatCurrency(c.valor_faltante ?? 0)}.
            </p>
            {c.valor_a_recuperar > 0 && (
              <p className="font-medium text-destructive">
                Já saiu a mais: {formatCurrency(c.valor_a_recuperar)} a recuperar do fornecedor.
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
