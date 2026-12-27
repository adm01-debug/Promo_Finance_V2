// PÁGINA: PF Vinculada — Lei 15.270/2025 (IRPFM)
// IRRF de 10% no mês acima de R$ 50 mil + IRPFM anual (regra em lib/tributario/pf-vinculada)
import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowDown, TrendingDown, Info } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { ResultadoPf } from '@/components/tributario/pf/ResultadoPf';
import {
  calcularIrrfDividendosMes,
  otimizarProLabore,
  redistribuirProLabore,
  simularPessoaFisica,
  PF_LIMITE_IRRF_DIVIDENDOS_MENSAL,
  type ParametrosSimulacaoPF,
} from '@/lib/tributario/pf-vinculada';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

interface LinhaMes {
  dividendos: number;
  irrf: number;
}

export default function PfVinculada() {
  const [linhas, setLinhas] = useState<LinhaMes[]>(
    Array.from({ length: 12 }, () => ({ dividendos: 0, irrf: 0 }))
  );
  const [proLaboreAtual, setProLaboreAtual] = useState(0);
  // null = campo vazio (sem cenário B); 0 = simular sem pró-labore
  const [proLaboreMensal, setProLaboreMensal] = useState<number | null>(null);
  const [uniformeOpen, setUniformeOpen] = useState(false);
  const [uniformeValor, setUniformeValor] = useState('');

  const paramsPf = useMemo<ParametrosSimulacaoPF>(
    () => ({
      proLaboreMensal: proLaboreAtual,
      dividendosPorMes: linhas.map((l) => l.dividendos),
      irrfRetidoPorMes: linhas.map((l) => l.irrf),
    }),
    [linhas, proLaboreAtual]
  );

  const simulacaoPf = useMemo(() => simularPessoaFisica(paramsPf), [paramsPf]);

  // Comparativo: situação atual vs. outro pró-labore, com a mesma remuneração bruta
  const comparativo = useMemo(() => {
    if (proLaboreMensal === null) return null;
    const cenarioB = simularPessoaFisica(redistribuirProLabore(paramsPf, proLaboreMensal));
    return {
      totalCenarioBImposto: cenarioB.totalTributadoAnual,
      // Em centavos, para que resíduo de ponto flutuante não eleja um cenário.
      diferenca:
        Math.round((simulacaoPf.totalTributadoAnual - cenarioB.totalTributadoAnual) * 100) / 100,
      cargaProLabore: cenarioB.irpfProLabore + cenarioB.inss,
    };
  }, [paramsPf, proLaboreMensal, simulacaoPf]);

  const otimizacao = useMemo(() => otimizarProLabore(paramsPf), [paramsPf]);

  const setLinha = (idx: number, campo: keyof LinhaMes, valor: number) => {
    setLinhas((prev) => prev.map((l, i) => (i === idx ? { ...l, [campo]: valor } : l)));
  };

  const preencherUniforme = () => {
    setUniformeValor('');
    setUniformeOpen(true);
  };

  const confirmUniforme = () => {
    const v = Number(uniformeValor || 0);
    if (v > 0) setLinhas(Array.from({ length: 12 }, () => ({ dividendos: v, irrf: 0 })));
    setUniformeOpen(false);
  };

  useEffect(() => {
    const prev = document.title;
    document.title = 'PF Vinculada — IRPFM Lei 15.270/2025 | Promo Finance';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = meta?.content;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content =
      'Calcule o Imposto Mínimo PF (IRPFM) sobre dividendos da Lei 15.270/2025 e compare com pró-labore.';
    return () => {
      document.title = prev;
      if (meta && prevDesc !== undefined) meta.content = prevDesc;
    };
  }, []);

  return (
    <>
      <div className="container mx-auto p-6 space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">PF Vinculada — IRPFM</h1>
          <p className="text-sm text-muted-foreground mt-1">
            IRRF sobre dividendos acima de R${' '}
            {PF_LIMITE_IRRF_DIVIDENDOS_MENSAL.toLocaleString('pt-BR')}/mês e Imposto Mínimo PF
            anual. Vigência: 2026 (Lei 15.270/2025).
          </p>
        </header>

        <Alert>
          <Info className="h-4 w-4" aria-hidden />
          <AlertTitle>Como funciona o IRPFM</AlertTitle>
          <AlertDescription>
            Dividendos acima de R$ 50.000 no mês, pagos pela mesma fonte, sofrem IRRF de 10% sobre o
            total do mês. No ano, a renda acima de R$ 600.000 fica sujeita ao IRPFM (alíquota de 0%
            a 10% até R$ 1.200.000; 10% acima disso), com o IR já pago abatido. O IRRF é
            antecipação: o que exceder o mínimo devido é restituído no ajuste anual.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribuição mensal de dividendos</CardTitle>
            <CardDescription>
              Informe o valor recebido em cada mês. IRRF em branco = retenção de 10% pela regra.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="grid gap-2">
                <Label htmlFor="prolabore-atual">Pró-labore mensal atual (R$)</Label>
                <Input
                  id="prolabore-atual"
                  type="number"
                  min={0}
                  step={1000}
                  value={proLaboreAtual || ''}
                  onChange={(e) => setProLaboreAtual(Number(e.target.value))}
                  className="w-48"
                />
              </div>
              <Button variant="outline" size="sm" onClick={preencherUniforme}>
                Preencher 12 meses
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Distribuição mensal de dividendos">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 px-2">Mês</th>
                    <th className="py-2 px-2">Dividendos (R$)</th>
                    <th className="py-2 px-2">IRRF retido (R$)</th>
                    <th className="py-2 px-2">Base IRRF</th>
                    <th className="py-2 px-2">Alíquota</th>
                    <th className="py-2 px-2 text-right">IRRF do mês</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((linha, idx) => {
                    const irrfRegra = calcularIrrfDividendosMes(linha.dividendos);
                    return (
                      <tr key={idx} className="border-b last:border-b-0">
                        <td className="py-1.5 px-2 font-medium">{MESES[idx]}</td>
                        <td className="py-1.5 px-2">
                          <Input
                            type="number"
                            min={0}
                            step={1000}
                            value={linha.dividendos || ''}
                            onChange={(e) => setLinha(idx, 'dividendos', Number(e.target.value))}
                            className="h-8 w-32"
                            aria-label={`Dividendos de ${MESES[idx]}`}
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <Input
                            type="number"
                            min={0}
                            step={100}
                            value={linha.irrf || ''}
                            placeholder={irrfRegra ? String(irrfRegra) : undefined}
                            onChange={(e) => setLinha(idx, 'irrf', Number(e.target.value))}
                            className="h-8 w-28"
                            aria-label={`IRRF de ${MESES[idx]}`}
                          />
                        </td>
                        <td className="py-1.5 px-2 text-muted-foreground">
                          {formatCurrency(irrfRegra > 0 ? linha.dividendos : 0)}
                        </td>
                        <td className="py-1.5 px-2">
                          <Badge variant={irrfRegra > 0 ? 'destructive' : 'secondary'}>
                            {irrfRegra > 0 ? '10.0' : '0.0'}%
                          </Badge>
                        </td>
                        <td className="py-1.5 px-2 text-right font-medium">
                          {formatCurrency(linha.irrf || irrfRegra)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 font-semibold">
                    <td className="py-2 px-2">Total</td>
                    <td className="py-2 px-2">{formatCurrency(simulacaoPf.dividendosAnuais)}</td>
                    <td className="py-2 px-2" />
                    <td className="py-2 px-2" />
                    <td className="py-2 px-2" />
                    <td className="py-2 px-2 text-right text-destructive">
                      {formatCurrency(simulacaoPf.irrfDividendos)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>

        <ResultadoPf data={simulacaoPf} otimizacao={otimizacao} />

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="h-4 w-4" aria-hidden />
              Comparativo: dividendos vs. pró-labore
            </CardTitle>
            <CardDescription>
              Simule mover parte da remuneração para pró-labore, com o mesmo bruto anual. A alíquota
              mínima do IRPFM não muda; mudam o IRPF (abatido do mínimo) e o INSS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 max-w-sm">
              <Label htmlFor="prolabore">Pró-labore mensal proposto (R$)</Label>
              <Input
                id="prolabore"
                type="number"
                min={0}
                step={1000}
                value={proLaboreMensal ?? ''}
                onChange={(e) =>
                  setProLaboreMensal(e.target.value === '' ? null : Number(e.target.value))
                }
              />
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border p-4 space-y-1">
                <div className="text-xs text-muted-foreground">Cenário A — situação atual</div>
                <div className="text-2xl font-bold text-destructive">
                  {formatCurrency(simulacaoPf.totalTributadoAnual)}
                </div>
                <div className="text-xs text-muted-foreground">Carga anual do sócio</div>
              </div>

              <div className="rounded-lg border p-4 space-y-1">
                <div className="text-xs text-muted-foreground">
                  Cenário B — pró-labore + dividendos
                </div>
                <div className="text-2xl font-bold">
                  {comparativo ? formatCurrency(comparativo.totalCenarioBImposto) : '—'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {comparativo
                    ? `Inclui IRPF + INSS do pró-labore (${formatCurrency(comparativo.cargaProLabore)})`
                    : 'Informe o pró-labore proposto'}
                </div>
              </div>

              <div
                className={`rounded-lg border p-4 space-y-1 ${
                  !comparativo
                    ? ''
                    : comparativo.diferenca > 0
                      ? 'border-success bg-success/5'
                      : 'border-warning bg-warning/5'
                }`}
              >
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <ArrowDown className="h-3 w-3" aria-hidden /> Economia anual
                </div>
                <div
                  className={`text-2xl font-bold ${
                    !comparativo ? '' : comparativo.diferenca > 0 ? 'text-success' : 'text-warning'
                  }`}
                >
                  {comparativo ? formatCurrency(Math.abs(comparativo.diferenca)) : '—'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {!comparativo
                    ? 'Sem cenário B para comparar'
                    : comparativo.diferenca > 0
                      ? 'Cenário B é mais vantajoso'
                      : comparativo.diferenca < 0
                        ? 'Cenário A é mais vantajoso'
                        : 'Os dois cenários têm a mesma carga'}
                </div>
              </div>
            </div>

            <Alert>
              <Info className="h-4 w-4" aria-hidden />
              <AlertDescription className="text-xs">
                Pró-labore pela tabela progressiva de 2026 (isento até R$ 5.000) e INSS de 11%
                limitado ao teto. Considere também encargos patronais (~20% INSS) ao planejar a
                mudança.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
      <Dialog open={uniformeOpen} onOpenChange={setUniformeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Preencher 12 meses</DialogTitle>
            <DialogDescription>
              Valor mensal de dividendos a aplicar nos 12 meses (R$)?
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Valor"
            type="number"
            min={0}
            step={1000}
            value={uniformeValor}
            onChange={(e) => setUniformeValor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirmUniforme();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setUniformeOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmUniforme}>Aplicar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
