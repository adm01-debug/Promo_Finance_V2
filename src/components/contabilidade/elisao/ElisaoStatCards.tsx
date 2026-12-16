import { TrendingDown, Target, ShieldCheck, Calculator } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface ElisaoStatCardsProps {
  economiaTotal: number;
  /** Regime da simulação mais recente; `null` quando não há simulação salva. */
  regimeAtual?: string | null;
  /** Carga atual acima da simulada, em % (`economia / carga atual`). */
  gapPercentual?: number | null;
}

const TRIBUTOS_DO_REGIME: Record<string, string[]> = {
  'Lucro Presumido': ['PIS/COFINS Cumulativo', 'IRPJ/CSLL Presumido'],
  'Lucro Real': ['PIS/COFINS Não Cumulativo', 'IRPJ/CSLL Real'],
  'Simples Nacional': ['DAS unificado'],
};

const formatarPercentual = (valor: number) =>
  `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export function ElisaoStatCards({
  economiaTotal,
  regimeAtual,
  gapPercentual,
}: ElisaoStatCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="bg-emerald-500/5 border-emerald-500/20">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Economia Potencial (Total)</CardTitle>
          <TrendingDown className="h-4 w-4 text-emerald-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-emerald-700">
            R$ {economiaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-emerald-600/70 mt-1 flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Baseado em 12 meses de análise
          </p>
        </CardContent>
      </Card>

      <Card className="bg-primary/5 border-primary/20">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Gap de Eficiência</CardTitle>
          <Target className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          {gapPercentual == null ? (
            <>
              <div className="text-2xl font-bold text-muted-foreground">—</div>
              <p className="text-[10px] text-muted-foreground mt-1">
                Sem simulação salva para comparar carga atual e otimizada
              </p>
            </>
          ) : (
            <>
              <div className="text-2xl font-bold text-primary">
                {formatarPercentual(gapPercentual)}
              </div>
              <Progress value={Math.min(100, Math.max(0, gapPercentual))} className="h-1.5 mt-2" />
              <p className="text-[10px] text-muted-foreground mt-1">
                Carga atual acima do cenário simulado
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Regime Atual</CardTitle>
          <Calculator className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{regimeAtual ?? 'Não informado'}</div>
          <div className="flex gap-2 mt-1 flex-wrap">
            {(TRIBUTOS_DO_REGIME[regimeAtual ?? ''] ?? []).map((tributo) => (
              <Badge key={tributo} variant="outline" className="text-[9px]">
                {tributo}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
