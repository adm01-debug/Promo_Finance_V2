import { Loader2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useTributosDetalhadosSimulacao } from '@/hooks/useTributosDetalhadosSimulacao';
import { formatarMoeda } from '@/lib/contabilidade/simulacao-regimes';
import { compoeCarga, formatarPercentual } from '@/lib/contabilidade/tributos-detalhados';

interface Props {
  simulacaoId: string;
  empresaId: string;
}

/** Detalhe por tributo de um cenário: lê `simulacao_tributos_detalhados`, somente leitura. */
export function TributosDetalhadosCenario({ simulacaoId, empresaId }: Props) {
  const { data: grupos, isLoading, error } = useTributosDetalhadosSimulacao(simulacaoId, empresaId);

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Carregando tributos do cenário...
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="text-xs text-destructive">
        Não foi possível carregar o detalhe por tributo:{' '}
        {error instanceof Error ? error.message : String(error)}
      </p>
    );
  }
  if (!grupos || grupos.length === 0) {
    return <p className="text-xs text-muted-foreground">Cenário sem detalhamento por tributo.</p>;
  }

  return (
    <div className="space-y-3">
      {grupos.map((grupo) => (
        <div key={grupo.sistema} className="space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span>{grupo.rotulo}</span>
            <span className="font-mono">{formatarMoeda(grupo.total)}</span>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="h-8 text-[11px]">Tributo</TableHead>
                <TableHead className="h-8 text-right text-[11px]">Base</TableHead>
                <TableHead className="h-8 text-right text-[11px]">Alíquota</TableHead>
                <TableHead className="h-8 text-right text-[11px]">Créditos</TableHead>
                <TableHead className="h-8 text-right text-[11px]">Apurado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grupo.linhas.map((linha) => (
                <TableRow key={linha.id}>
                  <TableCell className="py-1 text-xs">
                    <div className="font-medium">{linha.tributo}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {linha.base_legal}
                      {!compoeCarga(linha) && ' · referência (não soma na carga)'}
                    </div>
                  </TableCell>
                  <TableCell className="py-1 text-right font-mono text-xs">
                    {formatarMoeda(linha.base_calculo)}
                  </TableCell>
                  <TableCell className="py-1 text-right font-mono text-xs">
                    {formatarPercentual(linha.aliquota)}
                  </TableCell>
                  <TableCell className="py-1 text-right font-mono text-xs">
                    {formatarMoeda(linha.creditos)}
                  </TableCell>
                  <TableCell className="py-1 text-right font-mono text-xs">
                    {formatarMoeda(linha.valor_apurado)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
