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
import { versaoDesatualizada } from '@/lib/tributario/versao';
import {
  REGIMES_ORDEM,
  ROTULO_REGIME,
  achatarInputs,
  rotuloCampoInput,
  type SimulacaoHistorico,
  type ValorCampo,
} from '@/lib/tributario/simulacoes-historico';
import { formatarCarga, formatarValorCampo } from './formatacao';

interface Props {
  simulacao: SimulacaoHistorico | null;
  usuarioAtualId?: string | null;
  onOpenChange: (aberto: boolean) => void;
}

export function SimulacaoDetalheDialog({ simulacao, usuarioAtualId, onOpenChange }: Props) {
  const campos: [string, ValorCampo][] = useMemo(
    () => (simulacao?.inputs ? Object.entries(achatarInputs(simulacao.inputs)) : []),
    [simulacao]
  );

  return (
    <Dialog open={!!simulacao} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        {simulacao && (
          <>
            <DialogHeader>
              <DialogTitle>Simulação de {formatDateTime(simulacao.criadaEm)}</DialogTitle>
              <DialogDescription>
                Período {simulacao.periodoInicio.slice(0, 4)} · motor v{simulacao.versaoMotor}
                {versaoDesatualizada(simulacao.versaoMotor) && ' (desatualizado)'} ·{' '}
                {simulacao.tempoExecucaoMs ?? '—'} ms ·{' '}
                {simulacao.executadaPor && simulacao.executadaPor === usuarioAtualId
                  ? 'executada por você'
                  : 'executada por outro usuário'}
              </DialogDescription>
            </DialogHeader>

            <section className="space-y-1 rounded-md border border-border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">Regime recomendado:</span>
                <Badge>
                  {simulacao.regimeRecomendado ? ROTULO_REGIME[simulacao.regimeRecomendado] : '—'}
                </Badge>
                {simulacao.economiaAnual !== null && (
                  <span className="text-muted-foreground">
                    Economia anual vs regime atual:{' '}
                    <strong className="text-success">
                      {formatCurrency(simulacao.economiaAnual)}
                    </strong>
                  </span>
                )}
              </div>
              {simulacao.motivo && <p className="text-muted-foreground">{simulacao.motivo}</p>}
              {simulacao.baseLegal && (
                <p className="text-xs text-muted-foreground">Base legal: {simulacao.baseLegal}</p>
              )}
            </section>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Regime</TableHead>
                  <TableHead className="text-right">Total de tributos</TableHead>
                  <TableHead className="text-right">Carga efetiva</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {REGIMES_ORDEM.map((regime) => {
                  const c = simulacao.cenarios[regime];
                  const situacao = !c
                    ? 'Sem resultado salvo'
                    : c.elegivel
                      ? 'Elegível'
                      : (c.motivoInelegibilidade ?? 'Inelegível');
                  return (
                    <TableRow key={regime}>
                      <TableCell className="font-medium">
                        {ROTULO_REGIME[regime]}
                        {simulacao.regimeRecomendado === regime && (
                          <Badge variant="outline" className="ml-2 text-[10px]">
                            recomendado
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {c ? formatCurrency(c.totalTributos) : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        {c ? formatarCarga(c.cargaEfetiva) : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{situacao}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {simulacao.alertas.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-warning space-y-1">
                {simulacao.alertas.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            )}

            <section>
              <h3 className="text-sm font-semibold mb-2">Inputs usados</h3>
              {campos.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Inputs não reconhecidos neste registro — a simulação não pode ser reexecutada.
                </p>
              ) : (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs">
                  {campos.map(([campo, valor]) => (
                    <div
                      key={campo}
                      className="flex justify-between gap-2 border-b border-border/50 py-1"
                    >
                      <dt className="text-muted-foreground">{rotuloCampoInput(campo)}</dt>
                      <dd className="font-medium">{formatarValorCampo(valor)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="mt-2 break-all text-[10px] text-muted-foreground">
                Hash dos inputs: {simulacao.hashInputs}
              </p>
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
