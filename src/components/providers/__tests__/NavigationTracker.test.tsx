import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { __resetScrollMemoryForTests } from '@/lib/scrollMemory';
import { registerUnsavedGuard } from '@/lib/unsaved-guard';

vi.mock('@/hooks/useRecentItems', () => ({
  useRecentItems: () => ({ addRecentItem: vi.fn() }),
}));
const authState = vi.hoisted(() => ({ currentEmpresaId: null as string | null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ hasRole: () => true, currentEmpresaId: authState.currentEmpresaId }),
}));
vi.mock('@/hooks/useUserEmpresas', () => ({
  useUserEmpresas: () => ({
    data: [
      { empresa_id: 'e1', empresa: { nome_fantasia: 'Matriz', razao_social: 'Promo Matriz Ltda' } },
      { empresa_id: 'e2', empresa: { nome_fantasia: null, razao_social: 'Promo Filial Ltda' } },
    ],
  }),
}));

import { NavigationTracker } from '../NavigationTracker';

let nav: NavigateFunction;
function NavCapture() {
  nav = useNavigate();
  const { pathname, search } = useLocation();
  return <span data-testid="loc">{pathname + search}</span>;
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

describe('NavigationTracker — clique em notificação via service worker (N-186)', () => {
  let sw: EventTarget & { startMessages: () => void };

  beforeEach(() => {
    sw = Object.assign(new EventTarget(), { startMessages: vi.fn() });
    Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true });
  });
  afterEach(() => {
    registerUnsavedGuard(null);
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  const postFromSw = (data: unknown, origin = window.location.origin) =>
    act(() => {
      sw.dispatchEvent(new MessageEvent('message', { data, origin }));
    });

  it('navega in-app para a URL da notificação, sem recarregar o documento', () => {
    renderTracker('/contas-pagar');
    postFromSw({ type: 'nav', url: '/seguranca?resolve=a1' });
    expect(screen.getByTestId('loc')).toHaveTextContent('/seguranca?resolve=a1');
  });

  it('com formulário sujo, passa pela guarda de não salvos', () => {
    const requestLeave = vi.fn();
    registerUnsavedGuard({ isDirty: () => true, requestLeave });
    renderTracker('/contas-pagar');
    postFromSw({ type: 'nav', url: '/alertas' });
    expect(screen.getByTestId('loc')).toHaveTextContent('/contas-pagar');
    expect(requestLeave).toHaveBeenCalledTimes(1);
    act(() => requestLeave.mock.calls[0][0]());
    expect(screen.getByTestId('loc')).toHaveTextContent('/alertas');
  });

  it('ignora mensagem de outra origem, URL externa ou de outro tipo', () => {
    renderTracker('/contas-pagar');
    postFromSw({ type: 'nav', url: '/alertas' }, 'https://evil.example');
    postFromSw({ type: 'nav', url: 'https://evil.example/x' });
    postFromSw({ type: 'outro', url: '/alertas' });
    expect(screen.getByTestId('loc')).toHaveTextContent('/contas-pagar');
  });
});

describe('NavigationTracker — document.title com a empresa (N-200)', () => {
  afterEach(() => {
    authState.currentEmpresaId = null;
  });

  it('inclui o nome fantasia (ou razão social) da empresa ativa', () => {
    authState.currentEmpresaId = 'e1';
    const { rerender } = renderTracker('/contas-pagar');
    expect(document.title).toBe('Contas a Pagar · Matriz — Promo Finance');

    authState.currentEmpresaId = 'e2';
    rerender(
      <MemoryRouter initialEntries={['/contas-pagar']}>
        <NavCapture />
        <NavigationTracker />
      </MemoryRouter>
    );
    expect(document.title).toBe('Contas a Pagar · Promo Filial Ltda — Promo Finance');
  });

  it('sem empresa resolvida, mantém só a rota', () => {
    renderTracker('/contas-pagar');
    expect(document.title).toBe('Contas a Pagar — Promo Finance');
  });

  it('rota sensível não expõe empresa nem token', () => {
    authState.currentEmpresaId = 'e1';
    renderTracker('/contador/tok-123');
    expect(document.title).toBe('Promo Finance');
  });
});
