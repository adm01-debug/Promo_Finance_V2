/**
 * Alíquotas de referência do IBS/CBS publicadas pela RFB, ano a ano.
 *
 * Existe porque a calculadora usava só `CRONOGRAMA_OFICIAL` (valores do
 * cronograma de transição) enquanto o catálogo oficial — alimentado pela edge
 * `sync-aliquota-referencia` — não era lido em lugar nenhum fora do painel de
 * telemetria administrativa.
 */
import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  CRONOGRAMA_OFICIAL,
  obterLinhaCronograma,
} from '@/lib/reforma-tributaria/cronograma-oficial';
import {
  divergenciaEmPontosPercentuais,
  fracaoDePercentual,
} from '@/lib/tributario/catalogos/aliquotas-referencia';
import { useResumoAliquotaReferencia } from '@/hooks/useAliquotasReferencia';
import { pct } from '@/pages/tributario/IpiIss.helpers';

interface LinhaComparativa {
  chave: string;
  rotulo: string;
  motor: number;
  referencia: number | null;
}

function situacao(
  linha: LinhaComparativa,
  falhaLeitura: boolean
): {
  rotulo: string;
  variant: 'default' | 'destructive' | 'outline';
} {
  const dif = divergenciaEmPontosPercentuais(linha.motor, linha.referencia);
  if (dif === null) {
    return { rotulo: falhaLeitura ? 'Não lida' : 'Sem referência', variant: 'outline' };
  }
  if (dif === 0) return { rotulo: 'Igual', variant: 'default' };
  return { rotulo: 'Divergente', variant: 'destructive' };
}

export function AliquotasReferenciaTab() {
  const anos = CRONOGRAMA_OFICIAL.map((l) => l.ano);
  const [ano, setAno] = useState<number>(anos[0]);

  const resumo = useResumoAliquotaReferencia(ano);
  const cronograma = obterLinhaCronograma(ano);

  const linhas = useMemo<LinhaComparativa[]>(() => {
    if (!cronograma) return [];
    const totalMotor = cronograma.cbs + cronograma.ibsUf + cronograma.ibsMun;
    return [
      { chave: 'cbs', rotulo: 'CBS', motor: cronograma.cbs, referencia: resumo.cbs },
      {
        chave: 'ibs_uf',
        rotulo: 'IBS estadual',
        motor: cronograma.ibsUf,
        referencia: resumo.ibsUf,
      },
      {
        chave: 'ibs_mun',
        rotulo: 'IBS municipal (média dos municípios)',
        motor: cronograma.ibsMun,
        referencia: resumo.ibsMun,
      },
      { chave: 'total', rotulo: 'CBS + IBS', motor: totalMotor, referencia: resumo.total },
    ];
  }, [cronograma, resumo.cbs, resumo.ibsUf, resumo.ibsMun, resumo.total]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <CardTitle>Alíquotas de referência — IBS e CBS</CardTitle>
            <CardDescription>
              Valores sincronizados do ambiente piloto da calculadora da Receita Federal, ao lado do
              que o motor tributário aplica na simulação.
            </CardDescription>
          </div>
          <div className="w-full space-y-2 md:w-40">
            <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
              <SelectTrigger aria-label="Ano de referência">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {anos.map((a) => (
                  <SelectItem key={a} value={String(a)}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {resumo.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tributo</TableHead>
                    <TableHead className="text-right">Referência RFB</TableHead>
                    <TableHead className="text-right">Motor tributário</TableHead>
                    <TableHead className="text-right">Diferença</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.map((linha) => {
                    const s = situacao(linha, resumo.isError);
                    const dif = divergenciaEmPontosPercentuais(linha.motor, linha.referencia);
                    return (
                      <TableRow key={linha.chave}>
                        <TableCell>{linha.rotulo}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {linha.referencia === null ? '—' : pct(linha.referencia)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {pct(fracaoDePercentual(linha.motor))}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {dif === null || dif === 0
                            ? '—'
                            : `${dif > 0 ? '+' : ''}${dif.toFixed(3).replace('.', ',')} p.p.`}
                        </TableCell>
                        <TableCell>
                          <Badge variant={s.variant}>{s.rotulo}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {resumo.isError && (
            <Alert variant="error">
              <AlertDescription>
                Não foi possível ler o catálogo de alíquotas de referência.
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-3"
                  onClick={() => void resumo.refetch()}
                >
                  Tentar de novo
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {(!resumo.isError || resumo.fonte) && (
            <p className="text-sm text-muted-foreground">
              {resumo.fonte
                ? `Fonte: ${resumo.fonte}, carregada em ${
                    resumo.carregadoEm ? new Date(resumo.carregadoEm).toLocaleString('pt-BR') : '—'
                  }.`
                : 'Nenhuma alíquota de referência carregada para este ano.'}
              {resumo.municipios > 0 &&
                ` IBS municipal calculado sobre ${resumo.municipios} município(s).`}
            </p>
          )}

          <Alert variant="info">
            <AlertDescription>
              A referência vem da API de dados abertos do ambiente piloto da RFB e não deve ser lida
              como a alíquota cobrada no ano; o motor aplica o cronograma de transição (LC
              214/2025). Em 2026, ano-teste, as colunas divergem: o cronograma aplica CBS de 0,9% e
              IBS de teste, enquanto a referência traz valores próprios de CBS, IBS estadual e
              municipal.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
