import { Fragment, useMemo, useState } from 'react';
import { Activity, Play, RefreshCw } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatarDuracao } from '@/hooks/useSlowQueryAlerts';
import { useExecutarRpc, useMetricasRpc } from '@/hooks/useObservabilidadeBanco';
import {
  FUNCOES_RPC_PERMITIDAS,
  resumirMetricasRpc,
  serieTemporalRpc,
  type FuncaoRpcPermitida,
} from '@/lib/observabilidade-banco';

const JANELAS = [
  { horas: 24, passo: 1, rotulo: '24 h' },
  { horas: 24 * 7, passo: 6, rotulo: '7 dias' },
  { horas: 24 * 30, passo: 24, rotulo: '30 dias' },
] as const;

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

function formatarPercentual(fracao: number): string {
  return `${(fracao * 100).toFixed(1).replace('.', ',')}%`;
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Métricas das RPCs de observabilidade (`rpc_observability_metrics`): latência
 * p50/p95, taxa de erro e últimas falhas por função, mais a execução manual de
 * uma função da lista permitida (cada execução entra na própria métrica).
 */
export function RpcMetricsPanel() {
  const [indiceJanela, setIndiceJanela] = useState(0);
  const janela = JANELAS[indiceJanela];
  const { data, isLoading, error, refetch, isFetching } = useMetricasRpc(janela.horas);
  const executar = useExecutarRpc();
  const [funcao, setFuncao] = useState<FuncaoRpcPermitida>(FUNCOES_RPC_PERMITIDAS[0]);
  const [aberta, setAberta] = useState<string | null>(null);

  const metricas = useMemo(() => data?.metricas ?? [], [data]);
  const resumos = useMemo(() => resumirMetricasRpc(metricas), [metricas]);
  const serie = useMemo(
    () =>
      serieTemporalRpc(metricas, { janelaHoras: janela.horas, passoHoras: janela.passo }).map(
        (p) => ({
          ...p,
          rotulo: new Date(p.inicio).toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            ...(janela.passo < 24 ? { hour: '2-digit' } : {}),
          }),
        })
      ),
    [metricas, janela]
  );

  const totalChamadas = metricas.length;
  const totalFalhas = metricas.filter((m) => !m.success).length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4" aria-hidden />
            Métricas das RPCs de observabilidade
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Latência (p50/p95 das chamadas bem-sucedidas), taxa de erro e últimas falhas de cada
            função executada pelo painel ou pelos jobs de observabilidade.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Atualizar métricas de RPC"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {JANELAS.map((j, i) => (
            <Button
              key={j.rotulo}
              size="sm"
              variant={i === indiceJanela ? 'default' : 'outline'}
              onClick={() => setIndiceJanela(i)}
            >
              {j.rotulo}
            </Button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Select value={funcao} onValueChange={(v) => setFuncao(v as FuncaoRpcPermitida)}>
              <SelectTrigger className="w-[280px]" aria-label="Função a executar">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FUNCOES_RPC_PERMITIDAS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              onClick={() => executar.mutate(funcao)}
              disabled={executar.isPending}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              {executar.isPending ? 'Executando…' : 'Executar agora'}
            </Button>
          </div>
        </div>

        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler as métricas de RPC: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && totalChamadas === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma chamada registrada nesta janela. As métricas aparecem quando uma função é
            executada pelo botão acima ou pelos jobs de observabilidade.
          </p>
        )}

        {!isLoading && !error && totalChamadas > 0 && (
          <>
            <p className="text-xs text-muted-foreground">
              {totalChamadas.toLocaleString('pt-BR')} chamadas na janela, {totalFalhas} com falha (
              {formatarPercentual(totalFalhas / totalChamadas)}).
              {data?.truncado &&
                ' Janela parcial: o limite de linhas foi atingido, as chamadas mais antigas ficaram de fora.'}
            </p>

            <div className="h-48 w-full" aria-label="Série de latência p95 e falhas por período">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={serie}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="rotulo" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis yAxisId="ms" tick={{ fontSize: 10 }} unit=" ms" />
                  <YAxis
                    yAxisId="n"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Bar
                    yAxisId="n"
                    dataKey="falhas"
                    name="Falhas"
                    fill="hsl(var(--destructive))"
                    opacity={0.6}
                  />
                  <Line
                    yAxisId="ms"
                    type="monotone"
                    dataKey="p95"
                    name="p95 (ms)"
                    stroke="hsl(var(--primary))"
                    dot={false}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Função</TableHead>
                  <TableHead className="text-right">Chamadas</TableHead>
                  <TableHead className="text-right">p50</TableHead>
                  <TableHead className="text-right">p95</TableHead>
                  <TableHead className="text-right">Máx.</TableHead>
                  <TableHead className="text-right">Erro</TableHead>
                  <TableHead>Última chamada</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resumos.map((r) => {
                  const expandida = aberta === r.funcao;
                  return (
                    <Fragment key={r.funcao}>
                      <TableRow>
                        <TableCell className="font-medium">
                          {r.ultimasFalhas.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setAberta(expandida ? null : r.funcao)}
                              aria-expanded={expandida}
                              className="text-left underline-offset-2 hover:underline"
                            >
                              {r.funcao}
                            </button>
                          ) : (
                            r.funcao
                          )}
                        </TableCell>
                        <TableCell className="text-right">{r.chamadas}</TableCell>
                        <TableCell className="text-right">
                          {r.p50 === null ? '—' : formatarDuracao(r.p50)}
                        </TableCell>
                        <TableCell className="text-right">
                          {r.p95 === null ? '—' : formatarDuracao(r.p95)}
                        </TableCell>
                        <TableCell className="text-right">
                          {r.maxMs === null ? '—' : formatarDuracao(r.maxMs)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={r.falhas > 0 ? 'destructive' : 'outline'}>
                            {formatarPercentual(r.taxaErro)}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatarDataHora(r.ultimaChamada)}</TableCell>
                      </TableRow>
                      {expandida && (
                        <TableRow>
                          <TableCell colSpan={7} className="bg-muted/40">
                            <p className="mb-1 text-xs font-medium">Últimas falhas</p>
                            <ul className="space-y-1">
                              {r.ultimasFalhas.map((f) => (
                                <li key={f.called_at} className="text-xs text-muted-foreground">
                                  {formatarDataHora(f.called_at)}
                                  {f.error_sqlstate ? ` · SQLSTATE ${f.error_sqlstate}` : ''} ·{' '}
                                  {f.error_message ?? 'sem mensagem'}
                                </li>
                              ))}
                            </ul>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}
