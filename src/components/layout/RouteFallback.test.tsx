/**
 * N-072 - fallback de rota mostra o esqueleto do shell (sidebar + header no
 * desktop; header + bottom nav no mobile) e não um spinner solto; rotas
 * públicas sem shell seguem com o PageLoading.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ mobile: false }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => mocks.mobile }));

import { RouteFallback } from './RouteFallback';

function renderEm(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RouteFallback />
    </MemoryRouter>
  );
}

describe('RouteFallback', () => {
  it('desktop: esqueleto com sidebar de 280px e header de 64px', () => {
    mocks.mobile = false;
    const { container } = renderEm('/contas-pagar');
    expect(screen.getByTestId('route-fallback-desktop')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('aside.w-\\[280px\\]')).not.toBeNull();
    expect(container.querySelector('.h-16.left-\\[280px\\]')).not.toBeNull();
    expect(screen.queryByText('Carregando...')).toBeNull();
  });

  it('mobile: esqueleto sem sidebar, com header e bottom nav', () => {
    mocks.mobile = true;
    const { container } = renderEm('/contas-pagar');
    expect(screen.getByTestId('route-fallback-mobile')).toBeInTheDocument();
    expect(container.querySelector('aside')).toBeNull();
    expect(container.querySelector('.h-20.bottom-0')).not.toBeNull();
  });

  it('rota pública (login) mantém o spinner sem shell', () => {
    mocks.mobile = false;
    renderEm('/auth');
    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(screen.queryByTestId('route-fallback-desktop')).toBeNull();
  });

  it.each(['/auth/corporate', '/contador/abc', '/status', '/reset-password'])(
    'rota pública %s não ganha shell',
    (path) => {
      mocks.mobile = false;
      renderEm(path);
      expect(screen.queryByTestId('route-fallback-desktop')).toBeNull();
    }
  );

  it.each(['/', '/authx', '/conciliacao'])('rota autenticada %s ganha shell', (path) => {
    mocks.mobile = false;
    renderEm(path);
    expect(screen.getByTestId('route-fallback-desktop')).toBeInTheDocument();
  });
});
