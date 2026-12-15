import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { RouteAnnouncer } from '../RouteAnnouncer';
import { getRouteLabel } from '@/lib/navigation';

let nav: NavigateFunction;
function NavCapture() {
  nav = useNavigate();
  return null;
}

function setup(initial = '/') {
  render(
    <MemoryRouter initialEntries={[initial]}>
      <NavCapture />
      <RouteAnnouncer />
    </MemoryRouter>
  );
  return screen.getByRole('status');
}

describe('RouteAnnouncer (N-015/N-091)', () => {
  it('é uma região viva polite e não anuncia a carga inicial', () => {
    const region = setup('/contas-pagar');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveClass('sr-only');
    expect(region).toHaveTextContent('');
  });

  it('anuncia o rótulo da nova rota ao navegar', () => {
    const region = setup('/');
    act(() => nav('/contas-pagar'));
    expect(region).toHaveTextContent(getRouteLabel('/contas-pagar'));
    act(() => nav('/contas-receber'));
    expect(region).toHaveTextContent(getRouteLabel('/contas-receber'));
  });

  it('não expõe token de rota sensível', () => {
    const region = setup('/');
    act(() => nav('/contador/tok-secreto-123'));
    expect(region).toHaveTextContent('Promo Finance');
    expect(region.textContent).not.toMatch(/tok-secreto/i);
  });
});
