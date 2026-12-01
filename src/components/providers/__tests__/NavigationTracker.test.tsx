import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { __resetScrollMemoryForTests } from '@/lib/scrollMemory';

vi.mock('@/hooks/useRecentItems', () => ({
  useRecentItems: () => ({ addRecentItem: vi.fn() }),
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ hasRole: () => true }),
}));

import { NavigationTracker } from '../NavigationTracker';

let nav: NavigateFunction;
function NavCapture() {
  nav = useNavigate();
  return null;
}

function renderTracker(initial = '/contas-pagar') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <NavCapture />
      <NavigationTracker />
    </MemoryRouter>
  );
}

describe('NavigationTracker — restauração de scroll (N-019)', () => {
  beforeEach(() => {
    // setup.ts troca o storage por vi.fn() sem estado: backing map por teste.
    const store: Record<string, string> = {};
    vi.mocked(sessionStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
    vi.mocked(sessionStorage.setItem).mockImplementation((k: string, v: string) => {
      store[k] = String(v);
    });
    __resetScrollMemoryForTests();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });
  });

  it('Voltar restaura a posição salva mesmo depois de a memória do módulo zerar (reload)', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderTracker('/contas-pagar');

    Object.defineProperty(window, 'scrollY', { value: 1234, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    act(() => nav('/contas-receber'));

    // Reload: memória do módulo some; só o sessionStorage fica.
    __resetScrollMemoryForTests();
    scrollTo.mockClear();
    act(() => nav(-1));

    expect(scrollTo).toHaveBeenCalledWith(0, 1234);
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });
});
