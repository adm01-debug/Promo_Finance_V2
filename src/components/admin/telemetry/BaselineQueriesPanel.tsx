import { useMemo, useState } from 'react';
import { Camera, GitCompare, RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useBaselinesPgss,
  useCapturarBaseline,
  useCompararBaseline,
} from '@/hooks/useObservabilidadeBanco';
import { rankearRegressoes, validarRotuloBaseline } from '@/lib/observabilidade-banco';
import { formatarDuracao } from '@/hooks/useSlowQueryAlerts';

function mensagemErro(err: unknown): string {
  return err instanceof Error ? err.message : 'erro desconhecido';
}

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Baseline do `pg_stat_statements`: congela o estado das consultas num momento
 * (ex.: antes de um deploy) e compara depois com o estado atual, listando as
 * que mais pioraram em tempo médio e chamadas.
 */
export function BaselineQueriesPanel() {
  const { data: baselines = [], isLoading, error, refetch, isFetching } = useBaselinesPgss();
  const capturar = useCapturarBaseline();
  const comparar = useCompararBaseline();
  const [rotulo, setRotulo] = useState('');
  const [erroRotulo, setErroRotulo] = useState<string | null>(null);
  const [comparada, setComparada] = useState<string | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  const regressoes = useMemo(
    () => (comparar.data ? rankearRegressoes(comparar.data, { limite: 10 }) : []),
    [comparar.data]
  );

  function aoCapturar(e: React.FormEvent) {
    e.preventDefault();
    const invalido = validarRotuloBaseline(rotulo);
    setErroRotulo(invalido);
    if (invalido) return;
    capturar.mutate(rotulo.trim(), { onSuccess: () => setRotulo('') });
  }

  function aoComparar(label: string) {
    setComparada(label);
    setAberta(null);
    comparar.mutate(label);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera className="h-4 w-4" aria-hidden />
            Baseline de consultas
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Congela o desempenho das consultas num momento (por exemplo, antes de um deploy) e
            compara depois com o estado atual para achar o que ficou mais lento.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Atualizar baselines"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={aoCapturar} className="flex flex-wrap items-start gap-2">
          <div className="min-w-[220px] flex-1 sm:max-w-sm">
            <Input
              value={rotulo}
              onChange={(e) => setRotulo(e.target.value)}
              placeholder="Rótulo da baseline (ex.: antes-do-deploy)"
              aria-label="Rótulo da baseline"
              aria-invalid={erroRotulo ? true : undefined}
              maxLength={64}
            />
            {erroRotulo && <p className="mt-1 text-xs text-destructive">{erroRotulo}</p>}
          </div>
          <Button type="submit" size="sm" disabled={capturar.isPending}>
            {capturar.isPending ? 'Capturando…' : 'Capturar baseline'}
          </Button>
        </form>

        {isLoading && <Skeleton className="h-24 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao listar as baselines: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && baselines.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma baseline capturada ainda. Use “Capturar baseline” para registrar o estado atual.
          </p>
        )}

        {!isLoading && !error && baselines.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rótulo</TableHead>
                <TableHead>Capturada em</TableHead>
                <TableHead className="text-right">Consultas</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {baselines.map((b) => (
                <TableRow key={`${b.label}|${b.captured_at}`}>
                  <TableCell className="font-medium">{b.label}</TableCell>
                  <TableCell>{formatarData(b.captured_at)}</TableCell>
                  <TableCell className="text-right">{b.linhas.toLocaleString('pt-BR')}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant={comparada === b.label ? 'default' : 'outline'}
                      onClick={() => aoComparar(b.label)}
                      disabled={comparar.isPending}
                      aria-label={`Comparar baseline ${b.label} com o estado atual`}
                    >
                      <GitCompare className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                      Comparar com agora
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {comparar.isPending && <Skeleton className="h-24 w-full" />}

        {comparar.isError && (
          <p className="text-sm text-destructive">
            Falha ao comparar com “{comparada}”: {comparar.error.message}
          </p>
        )}

        {comparar.isSuccess && (
          <div className="space-y-2">
            <p className="text-sm font-medium">
              Maiores regressões desde “{comparada}”{' '}
              <span className="text-xs font-normal text-muted-foreground">
                (média ≥ 20% pior, ao menos 5 chamadas agora; ordenadas pelo tempo extra acumulado)
              </span>
            </p>
            {regressoes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma consulta piorou além do limite em relação a essa baseline.
              </p>
            ) : (
              <ul className="space-y-2">
                {regressoes.map((r) => {
                  const expandida = aberta === r.queryid;
                  return (
                    <li key={r.queryid} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="destructive">
                          +{r.meanDeltaPct.toFixed(0).replace('.', ',')}% no tempo médio
                        </Badge>
                        <span className="text-sm font-medium">
                          {formatarDuracao(r.baselineMeanMs)} → {formatarDuracao(r.currentMeanMs)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          chamadas {r.baselineCalls.toLocaleString('pt-BR')} →{' '}
                          {r.currentCalls.toLocaleString('pt-BR')}
                          {r.callsDeltaPct !== null &&
                            ` (${r.callsDeltaPct >= 0 ? '+' : ''}${r.callsDeltaPct.toFixed(0)}%)`}
                          {' · '}tempo extra acumulado {formatarDuracao(r.impactoMs)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAberta(expandida ? null : r.queryid)}
                        aria-expanded={expandida}
                        className="mt-2 block w-full text-left"
                      >
                        <code
                          className={`block whitespace-pre-wrap break-all text-xs text-muted-foreground ${
                            expandida ? '' : 'line-clamp-2'
                          }`}
                        >
                          {r.query}
                        </code>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
