import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DreView } from '../DreView';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async () => {
  const real = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...real, useNavigate: () => navigateSpy };
});
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children, ...props }: Record<string, unknown>) => (
          <div {...props}>{children as React.ReactNode}</div>
        ),
    }
  ),
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const dre = {
  linhas: [],
  receitaBruta: 0,
  lucroLiquido: 0,
  totalNaoClassificado: 1234,
  naoClassificadas: [
    {
      codigo: '3.1.1',
      descricao: 'Despesa sem centro',
      tipo: 'despesa' as const,
      valor: 1234,
      partidas: 2,
      centro_resultado_sugerido: null,
    },
  ],
};

const renderView = () =>
  render(
    <MemoryRouter initialEntries={['/contabilidade']}>
      <Routes>
        <Route
          path="/contabilidade"
          element={
            <DreView
              dre={dre}
              empresaTitulo="Empresa Teste"
              ano={2026}
              mes={11}
              onOpenDrill={vi.fn()}
            />
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe('DreView - corrigir contas sem centro de resultado', () => {
  it('navega para a aba Plano de Contas', async () => {
    renderView();
    await userEvent.click(screen.getByRole('button', { name: /corrigir no plano de contas/i }));
    expect(navigateSpy).toHaveBeenCalledWith('/contabilidade?tab=plano');
  });
});
