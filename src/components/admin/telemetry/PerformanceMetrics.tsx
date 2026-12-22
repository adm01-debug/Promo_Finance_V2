import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFrontendPerformance24h, useNavegacao7d, useNavegacaoVoltar7d } from '@/hooks/useViews';
import { Activity, Gauge, Zap, Layout, MousePointer2, Timer, Route, Undo2 } from 'lucide-react';
import { formatarDuracao } from './formatar-duracao';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * N-151/N-152: rotas mais visitadas e o Voltar por metodo nos ultimos 7 dias.
 * Os dados vem de `vw_navegacao_7d`/`vw_navegacao_voltar_7d` (security_invoker)
 * sobre `frontend_performance_logs`; sem DDL na tabela.
 */
export function PerformanceMetrics() {
  // Etapa 221: media por metrica vem da view (uma linha por metrica). Somar no
  // cliente sobre o conjunto cru truncava em 1.000 linhas sem avisar.
  const { data: metrics, isLoading } = useFrontendPerformance24h();

  const getMetricIcon = (name: string) => {
    switch (name) {
      case 'LCP':
        return <Layout className="h-4 w-4" />;
      case 'FID':
        return <MousePointer2 className="h-4 w-4" />;
      case 'CLS':
        return <Zap className="h-4 w-4" />;
      case 'TTFB':
        return <Timer className="h-4 w-4" />;
      default:
        return <Gauge className="h-4 w-4" />;
    }
  };

  const getMetricRating = (name: string, value: number) => {
    if (name === 'LCP')
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    if (name === 'FID') return value <= 100 ? 'good' : value <= 300 ? 'needs-improvement' : 'poor';
    if (name === 'CLS') return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    if (name === 'FCP')
      return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
    if (name === 'TTFB')
      return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
    return 'neutral';
  };

  const formatValue = (name: string, value: number) => {
    if (name === 'CLS') return value.toFixed(3);
    if (value >= 1000) return `${(value / 1000).toFixed(2)}s`;
    return `${Math.round(value)}ms`;
  };

  if (isLoading) return <Skeleton className="h-[200px] w-full" />;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Activity className="h-4 w-4" /> Core Web Vitals (24h)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {metrics?.map((m) => {
              const rating = getMetricRating(m.metric_name, m.avg_value);
              return (
                <div key={m.metric_name} className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                    {getMetricIcon(m.metric_name)}
                    {m.metric_name}
                  </div>
                  <div className="text-xl font-bold">{formatValue(m.metric_name, m.avg_value)}</div>
                  <Badge
                    variant={
                      rating === 'good'
                        ? 'outline'
                        : rating === 'poor'
                          ? 'destructive'
                          : 'secondary'
                    }
                    className="w-fit text-[10px] px-1 h-4"
                  >
                    {rating === 'good' ? 'Bom' : rating === 'poor' ? 'Pobre' : 'Melhorar'}
                  </Badge>
                </div>
              );
            })}
            {(!metrics || metrics.length === 0) && (
              <p className="text-xs text-muted-foreground col-span-full py-4 text-center">
                Aguardando coleta de dados de performance...
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      <NavegacaoPanel />
    </div>
  );
}

/** Rotas mais visitadas e saidas pelo Voltar nos ultimos 7 dias. */
export function NavegacaoPanel() {
  const { data: rotas, isLoading: carregandoRotas } = useNavegacao7d();
  const { data: voltar, isLoading: carregandoVoltar } = useNavegacaoVoltar7d();

  if (carregandoRotas || carregandoVoltar) return <Skeleton className="h-[200px] w-full" />;

  const semDados = (!rotas || rotas.length === 0) && (!voltar || voltar.length === 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Route className="h-4 w-4" /> Navegação (7 dias)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {semDados ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Ainda sem eventos de navegação — os numeros aparecem assim que alguem trocar de tela.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="text-xs text-muted-foreground font-medium mb-2">
                Rotas mais visitadas
              </div>
              <ul className="space-y-1">
                {(rotas ?? []).slice(0, 10).map((r) => (
                  <li
                    key={r.url}
                    className="flex items-center justify-between text-xs border-b last:border-0 py-1"
                  >
                    <span className="truncate mr-2" title={r.url}>
                      {caminhoCurto(r.url)}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary" className="text-[10px] px-1 h-4 tabular-nums">
                        {r.visitas}
                      </Badge>
                      <span className="text-muted-foreground tabular-nums">
                        {formatarDuracao(r.permanencia_media_ms)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-medium mb-2 flex items-center gap-1">
                <Undo2 className="h-3.5 w-3.5" /> Saídas pelo Voltar
              </div>
              {!voltar || voltar.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">
                  Nenhuma saída pelo Voltar no período.
                </p>
              ) : (
                <ul className="space-y-1">
                  {voltar.slice(0, 10).map((v) => (
                    <li
                      key={`${v.origem}-${v.metodo}`}
                      className="flex items-center justify-between text-xs border-b last:border-0 py-1"
                    >
                      <span className="truncate mr-2" title={v.origem}>
                        {caminhoCurto(v.origem)}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <Badge variant="outline" className="text-[10px] px-1 h-4">
                          {v.metodo ?? '?'}
                        </Badge>
                        <span className="text-muted-foreground tabular-nums">{v.voltas} vezes</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function caminhoCurto(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}
