// COMPONENT: DRETributariaPanel (P10)
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download, TrendingDown, TrendingUp } from 'lucide-react';
import { useDRETributaria } from '@/hooks/useDRETributaria';

interface Props {
  empresaId: string;
}

const formatBRL = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

export function DRETributariaPanel({ empresaId }: Props) {
  const now = new Date();
  const [periodo, setPeriodo] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const { data: dre, isLoading, isError } = useDRETributaria(empresaId, periodo);

  const exportCSV = () => {
    if (!dre) return;
    const rows: [string, string][] = [
      ['Período', dre.periodo],
      ['Receita Bruta', formatBRL(dre.receita_bruta)],
      ...(dre.decomposicao === 'por_esfera'
        ? ([
            ['(-) Tributos federais', formatBRL(dre.tributos_federal ?? 0)],
            ['(-) Tributos municipais', formatBRL(dre.tributos_municipal ?? 0)],
          ] as [string, string][])
        : ([['(-) Tributos apurados', formatBRL(dre.deducoes.total)]] as [string, string][])),
      ['(=) Receita Líquida', formatBRL(dre.receita_liquida)],
      ...(dre.lucro_liquido != null
        ? ([
            ['(-) Custos', formatBRL(dre.custos ?? 0)],
            ['(=) Lucro Bruto', formatBRL(dre.lucro_bruto ?? 0)],
            ['(-) IRPJ', formatBRL(dre.irpj ?? 0)],
            ['(-) CSLL', formatBRL(dre.csll ?? 0)],
            ['(=) Lucro Líquido', formatBRL(dre.lucro_liquido)],
          ] as [string, string][])
        : ([['Custos e resultado', 'não calculados no período']] as [string, string][])),
      ['Carga Tributária %', `${dre.carga_tributaria_pct.toFixed(2)}%`],
    ];
    const csv =
      '\uFEFF' + rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dre-tributaria-${dre.periodo}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card className="border-none bg-background/20 backdrop-blur-3xl shadow-xl ring-1 ring-line-2 rounded-[2.5rem] overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>DRE Tributária</CardTitle>
          <div className="flex items-center gap-2">
            <input
              aria-label="Período"
              type="month"
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <Button size="sm" variant="outline" onClick={exportCSV} disabled={!dre}>
              <Download className="h-4 w-4" /> CSV
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className="h-64 w-full" />}
        {!isLoading && isError && (
          <p className="text-sm text-destructive">
            Não foi possível carregar a DRE tributária do período. Tente novamente.
          </p>
        )}
        {!isLoading && !isError && !dre && (
          <p className="text-sm text-muted-foreground">Sem dados para o período.</p>
        )}
        {dre && (
          <div className="space-y-1">
            <Row label="Receita Bruta" value={dre.receita_bruta} bold />
            <Section title="Tributos apurados na competência" />
            {dre.decomposicao === 'por_esfera' ? (
              <>
                <Row label="(-) Tributos federais" value={-(dre.tributos_federal ?? 0)} muted />
                <Row label="(-) Tributos municipais" value={-(dre.tributos_municipal ?? 0)} muted />
              </>
            ) : (
              <Row label="(-) Tributos apurados" value={-dre.deducoes.total} muted />
            )}
            <Row label="(=) Receita Líquida" value={dre.receita_liquida} bold />
            {dre.lucro_liquido != null ? (
              <>
                <Row label="(-) Custos" value={-(dre.custos ?? 0)} muted />
                <Row label="(=) Lucro Bruto" value={dre.lucro_bruto ?? 0} bold />
                <Row label="(-) IRPJ" value={-(dre.irpj ?? 0)} muted />
                <Row label="(-) CSLL" value={-(dre.csll ?? 0)} muted />
                <Row
                  label="(=) Lucro Líquido Tributário"
                  value={dre.lucro_liquido}
                  bold
                  highlight
                />
              </>
            ) : (
              <p className="px-2 pt-2 text-xs text-muted-foreground">
                Custos, lucro, IRPJ e CSLL não são calculados nesta competência: não há despesas
                lançadas para o período.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between p-3 rounded-md bg-muted">
              <span className="text-sm">Carga tributária total</span>
              <Badge variant="secondary">{dre.carga_tributaria_pct.toFixed(2)}%</Badge>
            </div>

            {dre.comparativo_regime_otimo && (
              <div className="mt-4 p-3 rounded-md border border-primary/30 bg-primary/5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {dre.comparativo_regime_otimo.economia_potencial > 0 ? (
                    <TrendingDown className="h-4 w-4 text-success" />
                  ) : (
                    <TrendingUp className="h-4 w-4 text-destructive" />
                  )}
                  Comparativo regime ótimo: <Badge>{dre.comparativo_regime_otimo.regime}</Badge>
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  Tributos estimados (regime ótimo, mensal):{' '}
                  <strong>{formatBRL(dre.comparativo_regime_otimo.tributos_estimados)}</strong>
                </div>
                <div className="text-sm">
                  Economia potencial:{' '}
                  <strong
                    className={
                      dre.comparativo_regime_otimo.economia_potencial > 0
                        ? 'text-success'
                        : 'text-destructive'
                    }
                  >
                    {formatBRL(dre.comparativo_regime_otimo.economia_potencial)}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  bold,
  muted,
  highlight,
}: {
  label: string;
  value: number;
  bold?: boolean;
  muted?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1.5 px-2 rounded ${highlight ? 'bg-primary/10' : ''}`}
    >
      <span
        className={`text-sm ${bold ? 'font-semibold' : ''} ${muted ? 'text-muted-foreground' : ''}`}
      >
        {label}
      </span>
      <span
        className={`text-sm tabular-nums ${bold ? 'font-semibold' : ''} ${value < 0 ? 'text-destructive' : ''}`}
      >
        {formatBRL(value)}
      </span>
    </div>
  );
}

function Section({ title }: { title: string }) {
  return (
    <div className="text-xs uppercase tracking-wide text-muted-foreground mt-3 mb-1 px-2">
      {title}
    </div>
  );
}
