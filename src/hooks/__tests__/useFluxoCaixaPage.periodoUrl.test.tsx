/** N-023: o horizonte do Fluxo de Caixa (abas 7d/15d/30d/90d) vive na URL. */
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ currentEmpresaId: 'empresa-A' }),
}));
vi.mock('@/hooks/useFluxoCaixa', () => ({
  useFluxoCaixaKPIs: () => ({ data: { saldoTotal: 0 }, isLoading: false, refetch: vi.fn() }),
  useFluxoCaixaProjetado: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
  calcularProjecoesReais: () => ({ otimista: [], realista: [], pessimista: [] }),
}));

import { useFluxoCaixaPage } from '../useFluxoCaixaPage';

function makeWrapper(initial: string) {
  return function wrapper({ children }: { children: React.ReactNode }) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return React.createElement(
      MemoryRouter,
      { initialEntries: [initial] },
      React.createElement(QueryClientProvider, { client }, children)
    );
  };
}

function useProbe() {
  const page = useFluxoCaixaPage();
  const nav: NavigateFunction = useNavigate();
  const { search } = useLocation();
  return { page, nav, search };
}

describe('useFluxoCaixaPage — horizonte na URL (N-023)', () => {
  it('abre no horizonte do link e ignora valor inválido', () => {
    const a = renderHook(useProbe, { wrapper: makeWrapper('/fluxo-caixa?periodo=90d') });
    expect(a.result.current.page.periodo).toBe('90d');
    const b = renderHook(useProbe, { wrapper: makeWrapper('/fluxo-caixa?periodo=999d') });
    expect(b.result.current.page.periodo).toBe('30d');
  });

  it('trocar de aba entra no histórico e Voltar retorna à anterior', () => {
    const { result } = renderHook(useProbe, { wrapper: makeWrapper('/fluxo-caixa') });
    act(() => result.current.page.setPeriodo('7d'));
    expect(result.current.search).toBe('?periodo=7d');
    act(() => result.current.page.setPeriodo('90d'));
    act(() => result.current.nav(-1));
    expect(result.current.page.periodo).toBe('7d');
    act(() => result.current.nav(-1));
    expect(result.current.page.periodo).toBe('30d');
    expect(result.current.search).toBe('');
  });
});
