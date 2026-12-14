import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ElisaoDashboardCharts } from '../ElisaoDashboardCharts';
import type { SimulacaoElisao } from '../ElisaoFiscalTab.types';

vi.mock('recharts', async () => {
  const original = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...original,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="grafico">{children}</div>
    ),
  };
});

const simulacoes: SimulacaoElisao[] = [
  {
    id: 's1',
    ano_referencia: 2026,
    regime_atual: 'simples',
    regime_simulado: 'presumido',
    carga_atual: 100000,
    carga_simulada: 80000,
    economia_estimada: 20000,
    premissas: null,
    detalhes: null,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
  },
  {
    id: 's2',
    ano_referencia: 2027,
    regime_atual: 'simples',
    regime_simulado: 'presumido',
    carga_atual: 120000,
    carga_simulada: 95000,
    economia_estimada: 25000,
    premissas: null,
    detalhes: null,
    created_at: '2026-11-02T10:00:00Z',
    updated_at: '2026-11-02T10:00:00Z',
  },
];

describe('ElisaoDashboardCharts', () => {
  it('renderiza os dois gráficos quando há simulações', () => {
    render(<ElisaoDashboardCharts simulacoes={simulacoes} />);
    expect(screen.getByText(/distribuição de carga por regime/i)).toBeInTheDocument();
    expect(screen.getByText(/histórico de gap fiscal/i)).toBeInTheDocument();
    expect(screen.getAllByTestId('grafico')).toHaveLength(2);
  });

  it('mostra estado vazio sem simulações', () => {
    render(<ElisaoDashboardCharts simulacoes={[]} />);
    expect(screen.getAllByText(/sem simulações registradas/i)).toHaveLength(2);
    expect(screen.queryByTestId('grafico')).not.toBeInTheDocument();
  });
});
