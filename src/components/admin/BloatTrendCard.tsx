import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { LineChart as LineChartIcon } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatarBytes } from '@/hooks/useIndexUsage';
import { useBloatSnapshots } from '@/hooks/useBloatSnapshots';
import { formatDate, formatDateTime } from '@/lib/formatters';

interface BloatTrendCardProps {
  /** Estado atual das tabelas (de `get_table_bloat`): fonte da lista e da tabela padrão. */
  linhas: { table_name: string; total_size_bytes: number }[];
  /** Janela em dias, a mesma do seletor do histórico de alertas. */
  dias: number;
}

const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

/**
 * Tendência diária de bloat (% de linhas mortas) e de tamanho de uma tabela,
 * a partir dos retratos gravados em `public.bloat_snapshots`.
 */
export function BloatTrendCard({ linhas, dias }: BloatTrendCardProps) {
  const [escolhida, setEscolhida] = useState<string | null>(null);

  const tabelas = useMemo(
    () => linhas.map((l) => l.table_name).sort((a, b) => a.localeCompare(b)),
    [linhas]
  );

  // Sem escolha do usuário, mostra a maior tabela (onde o bloat mais pesa em disco).
  const tabela = useMemo(() => {
    if (escolhida) return escolhida;
    if (linhas.length === 0) return null;
    return linhas.reduce((maior, l) =>
      Number(l.total_size_bytes) > Number(maior.total_size_bytes) ? l : maior
    ).table_name;
  }, [escolhida, linhas]);

  const { serie, resumo, isLoading, isError, refetch, isRefetching } = useBloatSnapshots(
    tabela,
    dias
  );

  const dadosGrafico = serie.map((s) => ({
    label: formatDate(s.snapshot_date).slice(0, 5),
    dead_ratio_pct: Number(s.dead_ratio_pct),
    tamanho_mb: Number(s.total_size_bytes) / 1024 ** 2,
  }));

  const linhasTabela = [...serie].reverse().slice(0, 60);

  return (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0 gap-2 flex-wrap">
        <CardTitle className="text-sm flex items-center gap-2">
          <LineChartIcon className="h-4 w-4" />
          Tendência diária (bloat_snapshots)
        </CardTitle>
        <Select value={tabela ?? undefined} onValueChange={setEscolhida}>
          <SelectTrigger className="w-64 h-8 text-xs font-mono" aria-label="Tabela">
            <SelectValue placeholder="Escolha uma tabela" />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {tabelas.map((t) => (
              <SelectItem key={t} value={t} className="font-mono text-xs">
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {!tabela ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            Escolha uma tabela para ver a tendência.
          </div>
        ) : isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : isError ? (
          <div className="text-center py-12 text-sm space-y-3">
            <p className="text-destructive">Não foi possível carregar a tendência de bloat.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
              Tentar de novo
            </Button>
          </div>
        ) : !resumo ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            Nenhum retrato diário de {tabela} nos últimos {dias} dias.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-muted-foreground">Dias com retrato</p>
                <p className="text-lg font-bold tabular-nums">{resumo.pontos}</p>
              </div>
              <div>
                <p className="text-muted-foreground">% Bloat (início → fim)</p>
                <p className="text-lg font-bold tabular-nums">
                  {pct(resumo.razaoInicial)} → {pct(resumo.razaoFinal)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Pico de % Bloat</p>
                <p className="text-lg font-bold tabular-nums">{pct(resumo.razaoMaxima)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Tamanho (início → fim)</p>
                <p className="text-lg font-bold tabular-nums">
                  {formatarBytes(resumo.bytesInicial)} → {formatarBytes(resumo.bytesFinal)}
                </p>
              </div>
            </div>

            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={dadosGrafico}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="ratio"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <YAxis
                  yAxisId="tamanho"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => `${Math.round(v)} MB`}
                />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Line
                  yAxisId="ratio"
                  type="monotone"
                  dataKey="dead_ratio_pct"
                  name="% Bloat"
                  stroke="hsl(var(--destructive))"
                  dot={false}
                />
                <Line
                  yAxisId="tamanho"
                  type="monotone"
                  dataKey="tamanho_mb"
                  name="Tamanho (MB)"
                  stroke="hsl(var(--primary))"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>

            <div className="overflow-x-auto max-h-[320px] overflow-y-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/60 backdrop-blur">
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium text-muted-foreground">Dia</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">
                      Linhas vivas
                    </th>
                    <th className="text-right p-3 font-medium text-muted-foreground">
                      Linhas mortas
                    </th>
                    <th className="text-right p-3 font-medium text-muted-foreground">% Bloat</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Tamanho</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">
                      Último autovacuum
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {linhasTabela.map((s) => (
                    <tr key={s.id} className="border-b border-border/30 hover:bg-muted/20">
                      <td className="p-3 text-xs whitespace-nowrap">
                        {formatDate(s.snapshot_date)}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {Number(s.live_rows).toLocaleString('pt-BR')}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {Number(s.dead_rows).toLocaleString('pt-BR')}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {pct(Number(s.dead_ratio_pct))}
                      </td>
                      <td className="p-3 text-right tabular-nums text-xs">
                        {formatarBytes(Number(s.total_size_bytes))}
                      </td>
                      <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                        {s.last_autovacuum || s.last_vacuum
                          ? formatDateTime(s.last_autovacuum ?? s.last_vacuum)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
