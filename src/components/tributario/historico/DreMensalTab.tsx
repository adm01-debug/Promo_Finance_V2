// TAB: DRE Mensal — Histórico Tributário
// Lê public.vw_dre_mensal (receita por tipo, tributos federais/municipais e
// carga tributária por mês), derivada de `faturamento_mensal`.

import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDREMensal } from '@/hooks/useViews';
import { formatCurrency } from '@/lib/formatters';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function pct(v: number | null | undefined): string {
  return v == null ? '—' : `${v.toFixed(2).replace('.', ',')}%`;
}

export function DreMensalTab({ empresaId }: { empresaId: string }) {
  const { data, isLoading, error } = useDREMensal(empresaId);

  // O hook ordena só por `mes`; com mais de um ano a série precisa de ano+mês.
  const linhas = useMemo(
    () =>
      [...(data ?? [])].sort((a, b) => (a.ano ?? 0) - (b.ano ?? 0) || (a.mes ?? 0) - (b.mes ?? 0)),
    [data]
  );

  const totais = useMemo(
    () =>
      linhas.reduce(
        (t, l) => ({
          receita: t.receita + (l.receita_bruta ?? 0),
          tributos: t.tributos + (l.total_tributos ?? 0),
        }),
        { receita: 0, tributos: 0 }
      ),
    [linhas]
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">DRE mensal</CardTitle>
        <CardDescription>
          Receita bruta por tipo, tributos federais e municipais e carga tributária de cada mês,
          calculados a partir do faturamento mensal cadastrado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler a DRE mensal: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && linhas.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum faturamento mensal cadastrado para esta empresa. Lance na aba Faturamento Mensal.
          </p>
        )}

        {!isLoading && !error && linhas.length > 0 && (
          <>
            <p className="text-sm text-muted-foreground">
              {linhas.length} meses · receita bruta {formatCurrency(totais.receita)} · tributos{' '}
              {formatCurrency(totais.tributos)} · carga{' '}
              {totais.receita > 0 ? pct((totais.tributos / totais.receita) * 100) : '—'}
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mês</TableHead>
                  <TableHead className="text-right">Receita bruta</TableHead>
                  <TableHead className="text-right">Serviços</TableHead>
                  <TableHead className="text-right">Vendas</TableHead>
                  <TableHead className="text-right">Federais</TableHead>
                  <TableHead className="text-right">Municipais</TableHead>
                  <TableHead className="text-right">Total tributos</TableHead>
                  <TableHead className="text-right">Carga</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => (
                  <TableRow key={`${l.ano}-${l.mes}`}>
                    <TableCell>
                      {MESES[(l.mes ?? 1) - 1]}/{l.ano}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.receita_bruta ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.receita_servicos ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.receita_vendas ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.impostos_federais ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.impostos_municipais ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(l.total_tributos ?? 0)}
                    </TableCell>
                    <TableCell className="text-right">{pct(l.carga_tributaria_pct)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}
