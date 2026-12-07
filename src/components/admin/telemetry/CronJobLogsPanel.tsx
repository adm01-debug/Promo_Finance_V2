import { useMemo, useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Timer } from 'lucide-react';

import { useCronJobLogs, type CronJobLogRow } from '@/hooks/useCronJobLogs';

const JANELAS = [7, 30, 90] as const;

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatarDuracao(ms: number | null): string {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Execuções dos jobs agendados (pg_cron). Mostra em tela o que antes só existia
 * em `public.cron_job_logs`: quantas vezes cada job rodou, quantas falharam e,
 * principalmente, a mensagem de erro da falha — o pg_cron marca "sucesso" mesmo
 * quando a função devolve erro, então sem isto o operador só vê o efeito
 * (cursor parado) e nunca a causa.
 */
export function CronJobLogsPanel() {
  const [dias, setDias] = useState<number>(30);
  const [jobSelecionado, setJobSelecionado] = useState<string | null>(null);
  const [apenasFalhas, setApenasFalhas] = useState(false);

  const { rows, resumos, isLoading, isError, refetch, isRefetching, truncado } =
    useCronJobLogs(dias);

  const totalFalhas = resumos.reduce((acc, r) => acc + r.falhas, 0);

  const execucoes = useMemo<CronJobLogRow[]>(() => {
    let lista = rows;
    if (jobSelecionado) lista = lista.filter((r) => r.job_name === jobSelecionado);
    if (apenasFalhas) lista = lista.filter((r) => r.success !== true);
    return lista.slice(0, 60);
  }, [rows, jobSelecionado, apenasFalhas]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4 text-muted-foreground" />
          Execuções dos jobs agendados
          {totalFalhas > 0 && (
            <Badge variant="destructive" className="text-[10px]">
              {totalFalhas} falha(s)
            </Badge>
          )}
        </CardTitle>
        <div className="flex items-center gap-1">
          {JANELAS.map((j) => (
            <Button
              key={j}
              size="sm"
              variant={dias === j ? 'secondary' : 'ghost'}
              className="h-7 px-2 text-xs"
              onClick={() => setDias(j)}
            >
              {j}d
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0"
            onClick={() => void refetch()}
            disabled={isRefetching}
            aria-label="Recarregar execuções dos jobs agendados"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar as execuções dos jobs agendados.
          </p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando execuções…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma execução de job registrada nos últimos {dias} dias.
          </p>
        ) : (
          <>
            <div className="space-y-1">
              {resumos.map((resumo) => {
                const ativo = jobSelecionado === resumo.jobName;
                return (
                  <button
                    key={resumo.jobName}
                    type="button"
                    onClick={() => setJobSelecionado(ativo ? null : resumo.jobName)}
                    aria-pressed={ativo}
                    className={`flex w-full items-start justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                      ativo ? 'border-primary bg-muted/50' : 'border-border hover:bg-muted/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {resumo.falhas > 0 ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        <span className="truncate text-xs font-medium text-foreground">
                          {resumo.jobName}
                        </span>
                        {resumo.falhas > 0 && (
                          <Badge variant="destructive" className="text-[10px]">
                            {resumo.falhas} falha(s)
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {resumo.ultimoErro
                          ? resumo.ultimoErro
                          : `Última execução em ${formatarData(resumo.ultimaExecucao)}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold text-foreground">
                        {resumo.execucoes.toLocaleString('pt-BR')} exec.
                      </p>
                      <p className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
                        <Timer className="h-3 w-3" />
                        {formatarDuracao(resumo.duracaoMediaMs)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={apenasFalhas ? 'secondary' : 'ghost'}
                className="h-7 px-2 text-xs"
                onClick={() => setApenasFalhas((v) => !v)}
              >
                Somente falhas
              </Button>
              {jobSelecionado && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setJobSelecionado(null)}
                >
                  Limpar filtro: {jobSelecionado}
                </Button>
              )}
              {truncado && (
                <span className="text-[11px] text-muted-foreground">
                  exibindo as {rows.length} execuções mais recentes do período
                </span>
              )}
            </div>

            {execucoes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma execução corresponde ao filtro aplicado.
              </p>
            ) : (
              <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {execucoes.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {row.success === true ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                        )}
                        <span className="text-xs font-medium text-foreground">
                          {formatarData(row.executed_at)}
                        </span>
                        <span className="truncate text-[11px] text-muted-foreground">
                          {row.job_name}
                        </span>
                      </div>
                      {row.error_message && (
                        <p className="mt-0.5 text-[11px] text-destructive">{row.error_message}</p>
                      )}
                    </div>
                    <p className="shrink-0 text-[10px] text-muted-foreground">
                      {formatarDuracao(row.duration_ms)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
