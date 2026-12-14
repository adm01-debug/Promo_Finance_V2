import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { SimulacaoElisao } from './ElisaoFiscalTab.types';

const COR_ATUAL = '#64748b';
const COR_SIMULADA = '#10b981';

function formatarEixo(valor: number) {
  if (Math.abs(valor) >= 1000) return `R$ ${(valor / 1000).toFixed(0)}k`;
  return `R$ ${valor.toFixed(0)}`;
}

interface Props {
  simulacoes: SimulacaoElisao[];
}

/** Dashboard de gap: carga por regime simulado e evolução da economia. */
export function ElisaoDashboardCharts({ simulacoes }: Props) {
  const porRegime = useMemo(() => {
    const mapa = new Map<string, { regime: string; atual: number; simulada: number }>();
    for (const sim of simulacoes) {
      const regime = sim.regime_simulado || 'Sem regime';
      const atual = mapa.get(regime) ?? { regime, atual: 0, simulada: 0 };
      atual.atual += Number(sim.carga_atual) || 0;
      atual.simulada += Number(sim.carga_simulada) || 0;
      mapa.set(regime, atual);
    }
    return Array.from(mapa.values());
  }, [simulacoes]);

  const historico = useMemo(
    () =>
      [...simulacoes]
        .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
        .map((sim) => ({
          periodo: sim.ano_referencia ? String(sim.ano_referencia) : formatarData(sim.created_at),
          economia: Number(sim.economia_estimada) || 0,
        })),
    [simulacoes]
  );

  const vazio = simulacoes.length === 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Distribuição de Carga por Regime</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {vazio ? (
            <p className="h-full flex items-center justify-center text-xs text-muted-foreground italic">
              Sem simulações registradas.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={porRegime}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="regime" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={formatarEixo} width={60} />
                <Tooltip formatter={(v) => formatarEixo(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="atual" name="Carga atual" fill={COR_ATUAL} radius={[3, 3, 0, 0]} />
                <Bar
                  dataKey="simulada"
                  name="Carga simulada"
                  fill={COR_SIMULADA}
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de Gap Fiscal</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {vazio ? (
            <p className="h-full flex items-center justify-center text-xs text-muted-foreground italic">
              Sem simulações registradas.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historico}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="periodo" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={formatarEixo} width={60} />
                <Tooltip formatter={(v) => formatarEixo(Number(v))} />
                <Line
                  type="monotone"
                  dataKey="economia"
                  name="Economia estimada"
                  stroke={COR_SIMULADA}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function formatarData(iso?: string) {
  if (!iso) return '-';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '-';
  return `${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
}
