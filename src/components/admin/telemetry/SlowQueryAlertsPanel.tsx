import { useMemo, useState } from 'react';
import { Gauge, RefreshCw, Search } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatarDuracao, JANELA_DIAS, useSlowQueryAlerts } from '@/hooks/useSlowQueryAlerts';

const FILTROS = [
  { valor: 'todas', rotulo: 'Todas' },
  { valor: 'critical', rotulo: 'Críticas' },
  { valor: 'warning', rotulo: 'Atenção' },
  { valor: 'info', rotulo: 'Info' },
] as const;

const ROTULO_SEVERIDADE: Record<string, string> = {
  critical: 'Crítica',
  warning: 'Atenção',
  info: 'Info',
};

function varianteSeveridade(severidade: string): 'destructive' | 'secondary' | 'outline' {
  if (severidade === 'critical') return 'destructive';
  if (severidade === 'warning') return 'secondary';
  return 'outline';
}

function mensagemErro(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'erro desconhecido';
}

export function SlowQueryAlertsPanel() {
  const { capturadoEm, consultas, capturasCriticasJanela, isLoading, error, refetch } =
    useSlowQueryAlerts();
  const [severidade, setSeveridade] = useState<string>('todas');
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return consultas.filter(
      (c) =>
        (severidade === 'todas' || c.severity === severidade) &&
        (!termo || c.query_normalized.toLowerCase().includes(termo))
    );
  }, [consultas, severidade, busca]);

  const criticasAgora = consultas.filter((c) => c.severity === 'critical').length;
  const piorMaximo = consultas.reduce((m, c) => Math.max(m, c.max_exec_ms), 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gauge className="h-4 w-4" aria-hidden />
            Consultas lentas do banco
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Captura automática de hora em hora das consultas mais lentas. Mostra o retrato mais
            recente; o histórico entra na contagem de críticas dos últimos {JANELA_DIAS} dias.
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void refetch()}
          aria-label="Atualizar consultas lentas"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Skeleton className="h-40 w-full" />}

        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Falha ao ler as consultas lentas: {mensagemErro(error)}
          </p>
        )}

        {!isLoading && !error && !capturadoEm && (
          <p className="text-sm text-muted-foreground">
            Nenhuma captura ainda. O cron capture-slow-queries grava a cada hora.
          </p>
        )}

        {!isLoading && !error && capturadoEm && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Kpi rotulo="Consultas na captura" valor={String(consultas.length)} />
              <Kpi
                rotulo="Críticas agora"
                valor={String(criticasAgora)}
                destaque={criticasAgora > 0}
              />
              <Kpi rotulo="Pior execução" valor={formatarDuracao(piorMaximo)} />
              <Kpi
                rotulo={`Capturas críticas (${JANELA_DIAS}d)`}
                valor={capturasCriticasJanela.toLocaleString('pt-BR')}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Última captura:{' '}
              {new Date(capturadoEm).toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {FILTROS.map((filtro) => (
                <Button
                  key={filtro.valor}
                  size="sm"
                  variant={severidade === filtro.valor ? 'default' : 'outline'}
                  onClick={() => setSeveridade(filtro.valor)}
                >
                  {filtro.rotulo}
                </Button>
              ))}
              <div className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Filtrar pelo texto da consulta"
                  aria-label="Filtrar consultas lentas"
                  className="pl-8"
                />
              </div>
            </div>

            {visiveis.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma consulta com esse filtro na última captura.
              </p>
            ) : (
              <ul className="space-y-2">
                {visiveis.map((c) => {
                  const expandida = aberta === c.id;
                  return (
                    <li key={c.id} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={varianteSeveridade(c.severity)}>
                          {ROTULO_SEVERIDADE[c.severity] ?? c.severity}
                        </Badge>
                        <span className="text-sm font-medium">
                          média {formatarDuracao(c.mean_exec_ms)} · máx{' '}
                          {formatarDuracao(c.max_exec_ms)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {c.calls.toLocaleString('pt-BR')} chamadas · total{' '}
                          {formatarDuracao(c.total_exec_ms)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAberta(expandida ? null : c.id)}
                        aria-expanded={expandida}
                        className="mt-2 block w-full text-left"
                      >
                        <code
                          className={`block whitespace-pre-wrap break-all text-xs text-muted-foreground ${
                            expandida ? '' : 'line-clamp-2'
                          }`}
                        >
                          {c.query_normalized}
                        </code>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Kpi({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className={`text-xl font-semibold ${destaque ? 'text-destructive' : ''}`}>{valor}</p>
    </div>
  );
}
