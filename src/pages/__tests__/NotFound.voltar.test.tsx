/**
 * N-056 — o Voltar do 404 é o BackButton: em entrada direta sobe para o
 * Dashboard (nunca sai do app), anuncia o destino e responde ao Alt+←.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { resetNavStack } from '@/lib/navigation';
import NotFound from '../NotFound';

function renderEntradaDireta() {
  return render(
    <MemoryRouter initialEntries={['/rota-inexistente']}>
      <TooltipProvider>
        <Routes>
          <Route path="/" element={<p>dashboard</p>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('NotFound — Voltar (N-056)', () => {
  beforeEach(() => resetNavStack());

  it('Voltar anuncia o Dashboard e leva a ele em entrada direta', async () => {
    renderEntradaDireta();
    expect(screen.getByRole('link', { name: 'Ir para o Dashboard' })).toHaveAttribute('href', '/');

    await userEvent.click(screen.getByRole('button', { name: 'Voltar para Dashboard' }));
    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });

  it('Alt+← faz o mesmo Voltar fora do MainLayout', () => {
    renderEntradaDireta();
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });
});
