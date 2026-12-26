import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { chamadas } = vi.hoisted(() => ({ chamadas: [] as [string, string, unknown[]][] }));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'emp-1' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const dados = tabela === 'contas_bancarias' ? [{ id: 'cb-1' }, { id: 'cb-2' }] : [];
      const resposta = { data: dados, error: null, count: dados.length };
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'gte', 'lt', 'lte', 'order'])
        q[m] = (...args: unknown[]) => {
          chamadas.push([tabela, m, args]);
          return q;
        };
      q.range = async () => resposta;
      q.then = (r: (v: unknown) => unknown) => Promise.resolve(resposta).then(r);
      return q;
    },
  },
}));

const { useBudgetsWithSpent } = await import('@/hooks/useBudget');
const { useFluxoCaixaHistorico } = await import('@/hooks/useFluxoCaixa');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
const argumento = (metodo: string, coluna: string) =>
  chamadas.find(([, m, args]) => m === metodo && args[0] === coluna)?.[2][1];

beforeEach(() => {
  chamadas.length = 0;
});

describe('useBudgetsWithSpent', () => {
  it.each([
    ['2026-12', '2027-01-01'],
    ['2027-12', '2028-01-01'],
    ['2027-01', '2027-02-01'],
  ])('período %s termina antes de %s', async (periodo, limite) => {
    const { result } = renderHook(() => useBudgetsWithSpent(periodo), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(argumento('lt', 'data_pagamento')).toBe(limite);
  });
});

describe('useFluxoCaixaHistorico', () => {
  it('lê só as contas da empresa ativa', async () => {
    const { result } = renderHook(() => useFluxoCaixaHistorico(30), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(argumento('eq', 'empresa_id')).toBe('emp-1');
    expect(argumento('in', 'conta_bancaria_id')).toEqual(['cb-1', 'cb-2']);
  });
});
