import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { resetNavStack } from '@/lib/navigation';
import AnomaliaDetalhe, { ANOMALIAS_PANEL_RETURN_KEY } from '../AnomaliaDetalhe';

type EstadoDetalhe = {
  data: unknown;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => void;
};

let estado: EstadoDetalhe;

vi.mock('@/hooks/useAnomaliaDetalhe', () => ({
  useAnomaliaDetalhe: () => estado,
}));
vi.mock('@/hooks/useRefetchAnomaliasOnFocus', () => ({
  useRefetchAnomaliasOnFocus: () => undefined,
}));

function LocalAtual() {
  const location = useLocation();
  return <div data-testid="local">{location.pathname + location.search}</div>;
}

function renderDetalhe() {
  return render(
    <MemoryRouter initialEntries={['/admin/insights-ia/anomalia/a1']}>
      <TooltipProvider>
        <Routes>
          <Route path="/admin/insights-ia/anomalia/:id" element={<AnomaliaDetalhe />} />
          <Route path="/admin/insights-ia" element={<LocalAtual />} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('AnomaliaDetalhe — Voltar único (N-012)', () => {
  beforeEach(() => {
    resetNavStack();
    // sessionStorage é um mock em src/test/setup.ts: o retorno é controlado aqui.
    vi.mocked(window.sessionStorage.getItem).mockReturnValue(null);
    estado = {
      data: undefined,
      isLoading: false,
      isFetching: false,
      error: new Error('falhou'),
      refetch: vi.fn(),
    };
  });

  it('estado de erro tem um só Voltar, que volta ao painel com os filtros', async () => {
    vi.mocked(window.sessionStorage.getItem).mockImplementation((chave) =>
      chave === ANOMALIAS_PANEL_RETURN_KEY ? '?severidade=alta&page=2' : null
    );
    renderDetalhe();

    const voltar = screen.getAllByRole('button', { name: /voltar/i });
    expect(voltar).toHaveLength(1);
    expect(voltar[0]).toHaveAccessibleName('Voltar para Insights de IA');
    expect(screen.queryByRole('link', { name: /voltar/i })).not.toBeInTheDocument();

    await userEvent.click(voltar[0]);
    expect(screen.getByTestId('local')).toHaveTextContent(
      '/admin/insights-ia?severidade=alta&page=2'
    );
  });

  it('estado carregando também tem um só Voltar', () => {
    estado = { ...estado, error: null, isLoading: true, isFetching: true };
    renderDetalhe();
    expect(screen.getAllByRole('button', { name: /voltar/i })).toHaveLength(1);
  });
});
