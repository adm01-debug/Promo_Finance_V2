import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFrontendPerformance24h } from '@/hooks/useViews';
import { Activity, Gauge, Zap, Layout, MousePointer2, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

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
                    rating === 'good' ? 'outline' : rating === 'poor' ? 'destructive' : 'secondary'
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
  );
}
