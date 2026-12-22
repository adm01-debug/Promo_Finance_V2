import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFrontendPerformance24h, useNavegacao7d } from '@/hooks/useViews';
import { Activity, Gauge, Zap, Layout, MousePointer2, Timer, Route } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export function PerformanceMetrics() {
  // Etapa 221: media por metrica vem da view (uma linha por metrica). Somar no
  // cliente sobre o conjunto cru truncava em 1.000 linhas sem avisar.
  const { data: metrics, isLoading } = useFrontendPerformance24h();
  // N-151/N-152: rotas mais visitadas e taxa de Voltar, agregadas no banco.
  const navegacao = useNavegacao7d();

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

  // "https://host/rota" -> "/rota" para o painel mostrar a rota, não o domínio.
  const rotaExibida = (url: string) => url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '') || '/';

  if (isLoading) return <Skeleton className="h-[200px] w-full" />;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Route className="h-4 w-4" /> Navegação (7 dias)
          </CardTitle>
          <CardDescription className="text-xs">
            Rotas mais visitadas e onde o Voltar é usado — N-151/N-152
          </CardDescription>
        </CardHeader>
        <CardContent>
          {navegacao.isLoading ? (
            <Skeleton className="h-[120px] w-full" />
          ) : (navegacao.data?.rotas.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground">
              Ainda sem eventos de navegação. O coletor começa a gravar assim que alguém navegar
              nesta versão.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Rotas mais visitadas</p>
                {(navegacao.data?.rotas ?? []).slice(0, 5).map((r) => (
                  <div key={r.url} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate" title={r.url}>
                      {rotaExibida(r.url)}
                    </span>
                    <span className="tabular-nums text-muted-foreground shrink-0">
                      {r.visitas}
                      {r.permanencia_media_ms > 0
                        ? ` · ${Math.round(r.permanencia_media_ms / 1000)}s`
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Voltar por rota</p>
                {(navegacao.data?.voltas ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhum Voltar registrado.</p>
                ) : (
                  (navegacao.data?.voltas ?? []).slice(0, 5).map((v) => (
                    <div
                      key={`${v.origem}-${v.metodo}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate" title={v.origem}>
                        {rotaExibida(v.origem)}
                      </span>
                      <Badge variant="secondary" className="text-[10px] px-1 h-4 shrink-0">
                        {v.metodo} · {v.voltas}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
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
    </div>
  );
}
