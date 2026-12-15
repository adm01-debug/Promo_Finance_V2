import { useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import {
  ROTULO_REGIME,
  compararSimulacoes,
  type SimulacaoHistorico,
} from '@/lib/tributario/simulacoes-historico';
import { formatarCarga, formatarValorCampo, formatarVariacao } from './formatacao';

interface Props {
  /** Par selecionado; a mais antiga vira "A" e a mais recente "B". */
  par: [SimulacaoHistorico, SimulacaoHistorico] | null;
  onOpenChange: (aberto: boolean) => void;
}

export function ComparacaoSimulacoesDialog({ par, onOpenChange }: Props) {
  const ordenado = useMemo<[SimulacaoHistorico, SimulacaoHistorico] | null>(() => {
    if (!par) return null;
    return par[0].criadaEm <= par[1].criadaEm ? [par[0], par[1]] : [par[1], par[0]];
  }, [par]);
  const cmp = useMemo(
    () => (ordenado ? compararSimulacoes(ordenado[0], ordenado[1]) : null),
    [ordenado]
  );

  return (
    <Dialog open={!!par} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        {ordenado && cmp && (
          <>
            <DialogHeader>
              <DialogTitle>Comparar simulações</DialogTitle>
              <DialogDescription>
                A = {formatDateTime(ordenado[0].criadaEm)} (mais antiga) · B ={' '}
                {formatDateTime(ordenado[1].criadaEm)} (mais recente). Variação = B − A.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">
                {cmp.mesmosInputs
                  ? 'Mesmos inputs'
                  : `${cmp.diferencasInputs.length} input(s) diferente(s)`}
              </Badge>
              <Badge
                variant="outline"
                className={cmp.recomendado.mudou ? 'text-warning border-warning/40' : ''}
              >
                Recomendado: {cmp.recomendado.a ? ROTULO_REGIME[cmp.recomendado.a] : '—'} →{' '}
                {cmp.recomendado.b ? ROTULO_REGIME[cmp.recomendado.b] : '—'}
                {cmp.recomendado.mudou ? ' (mudou)' : ''}
              </Badge>
              {cmp.motor.diferente && (
                <Badge variant="outline" className="text-warning border-warning/40">
                  Motor v{cmp.motor.a} → v{cmp.motor.b}
                </Badge>
              )}
              {cmp.economia.delta !== null && (
                <Badge variant="outline">
                  Economia anual: {formatarVariacao(cmp.economia.delta, formatCurrency)}
                </Badge>
              )}
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Regime</TableHead>
                  <TableHead className="text-right">A: tributos</TableHead>
                  <TableHead className="text-right">B: tributos</TableHead>
                  <TableHead className="text-right">Variação</TableHead>
                  <TableHead className="text-right">A: carga</TableHead>
                  <TableHead className="text-right">B: carga</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cmp.regimes.map((r) => (
                  <TableRow key={r.regime}>
                    <TableCell className="font-medium">{r.nome}</TableCell>
                    <TableCell className="text-right">
                      {r.a ? formatCurrency(r.a.totalTributos) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.b ? formatCurrency(r.b.totalTributos) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatarVariacao(r.deltaTotal, formatCurrency)}
                      {r.deltaPct !== null && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          ({formatarVariacao(r.deltaPct, (n) => `${n.toFixed(1)}%`)})
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.a ? formatarCarga(r.a.cargaEfetiva) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.b ? formatarCarga(r.b.cargaEfetiva) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <section>
              <h3 className="text-sm font-semibold mb-2">Inputs que mudaram</h3>
              {cmp.diferencasInputs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {cmp.mesmosInputs
                    ? 'Nenhum input diferente: as duas execuções partem dos mesmos dados.'
                    : 'Nenhuma diferença nos campos comparáveis (inputs ilegíveis em algum dos registros).'}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campo</TableHead>
                      <TableHead className="text-right">A</TableHead>
                      <TableHead className="text-right">B</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cmp.diferencasInputs.map((d) => (
                      <TableRow key={d.campo}>
                        <TableCell>{d.rotulo}</TableCell>
                        <TableCell className="text-right">{formatarValorCampo(d.a)}</TableCell>
                        <TableCell className="text-right">{formatarValorCampo(d.b)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
