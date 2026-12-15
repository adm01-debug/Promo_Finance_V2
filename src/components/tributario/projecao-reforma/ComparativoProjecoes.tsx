// Comparação simples, lado a lado, entre duas projeções salvas (por ano).
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/formatters';
import type { ProjecaoSalva } from '@/lib/tributario/projecao-reforma-salva';

interface Props {
  a: ProjecaoSalva;
  b: ProjecaoSalva;
}

const pp = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)} p.p.`;

export function ComparativoProjecoes({ a, b }: Props) {
  const porAnoA = new Map(a.anos.map((l) => [l.ano, l]));
  const porAnoB = new Map(b.anos.map((l) => [l.ano, l]));
  const anos = [...new Set([...porAnoA.keys(), ...porAnoB.keys()])].sort((x, y) => x - y);

  return (
    <Card data-testid="comparativo-projecoes">
      <CardHeader>
        <CardTitle>Comparativo</CardTitle>
        <CardDescription>
          {a.rotulo} (A) × {b.rotulo} (B). Diferença = B menos A.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2">Ano</th>
              <th className="text-right">Carga A</th>
              <th className="text-right">Carga B</th>
              <th className="text-right">Diferença</th>
              <th className="text-right">Tributos A</th>
              <th className="text-right">Tributos B</th>
              <th className="text-right">Diferença</th>
            </tr>
          </thead>
          <tbody>
            {anos.map((ano) => {
              const la = porAnoA.get(ano);
              const lb = porAnoB.get(ano);
              const cargaA = la ? Number(la.carga_percentual) : null;
              const cargaB = lb ? Number(lb.carga_percentual) : null;
              const totA = la ? Number(la.total_tributos) : null;
              const totB = lb ? Number(lb.total_tributos) : null;
              const dCarga = cargaA !== null && cargaB !== null ? cargaB - cargaA : null;
              const dTot = totA !== null && totB !== null ? totB - totA : null;
              return (
                <tr key={ano} className="border-b">
                  <td className="py-2 font-semibold">{ano}</td>
                  <td className="text-right">{cargaA === null ? '-' : `${cargaA.toFixed(2)}%`}</td>
                  <td className="text-right">{cargaB === null ? '-' : `${cargaB.toFixed(2)}%`}</td>
                  <td className="text-right">
                    {dCarga === null ? (
                      '-'
                    ) : (
                      <Badge variant={dCarga > 0 ? 'destructive' : 'secondary'}>{pp(dCarga)}</Badge>
                    )}
                  </td>
                  <td className="text-right">{totA === null ? '-' : formatCurrency(totA)}</td>
                  <td className="text-right">{totB === null ? '-' : formatCurrency(totB)}</td>
                  <td className="text-right">{dTot === null ? '-' : formatCurrency(dTot)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
