/**
 * N-013/N-055 — telas de borda (sem shell) usam o BackButton: o Voltar anuncia
 * o destino e passa pela guarda de não salvos, em vez de Link/navigate próprios.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactElement } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

import StatusPage from '../StatusPage';
import ResetPassword from '../ResetPassword';

function LocalAtual() {
  const location = useLocation();
  return <div data-testid="local">{location.pathname}</div>;
}

function renderEm(rota: string, pagina: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[rota]}>
        <TooltipProvider>
          <Routes>
            <Route path={rota} element={pagina} />
            <Route path="*" element={<LocalAtual />} />
          </Routes>
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Voltar das telas de borda', () => {
  it('StatusPage: "Voltar para Dashboard" leva ao app', async () => {
    renderEm('/status', <StatusPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Voltar para Dashboard' }));
    expect(screen.getByTestId('local')).toHaveTextContent(/^\/$/);
  });

  it('ResetPassword com link inválido: "Voltar ao Login" leva a /auth', async () => {
    renderEm('/reset-password', <ResetPassword />);
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar ao Login' }));
    expect(screen.getByTestId('local')).toHaveTextContent('/auth');
  });
});
