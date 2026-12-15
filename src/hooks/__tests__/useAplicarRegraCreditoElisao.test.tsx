import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  eqs: [] as Array<[string, unknown]>,
  resultado: { data: [{ id: 'c1' }] as Array<{ id: string }> | null, error: null as null },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/integrations/supabase/client', () => {
  const builder: Record<string, unknown> = {};
  builder.update = vi.fn(() => builder);
  builder.eq = vi.fn((col: string, val: unknown) => {
    mocks.eqs.push([col, val]);
    return builder;
  });
  builder.in = vi.fn(() => builder);
  builder.select = vi.fn(() => Promise.resolve(mocks.resultado));
  return { supabase: { from: vi.fn(() => builder) } };
});

// A empresa do auth é outra de propósito: a mutation deve usar a empresa do crédito.
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-do-auth' }) }));

import { useAplicarRegraCreditoElisao } from '../useRegrasCreditosElisao';

const aplicacao = {
  regra_id: 'r1',
  metodologia_aplicada: 'Regime não-cumulativo',
  valor_credito_calculado: 185,
  especificidade: 'ncm_exato' as const,
};

describe('useAplicarRegraCreditoElisao', () => {
  beforeEach(() => {
    mocks.eqs.length = 0;
    mocks.resultado = { data: [{ id: 'c1' }], error: null };
  });

  it('filtra o update e invalida pela empresa do crédito, não pela do auth', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const invalidar = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAplicarRegraCreditoElisao(), { wrapper });

    result.current.mutate({ id: 'c1', empresaId: 'emp-do-credito', aplicacao });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.eqs).toContainEqual(['id', 'c1']);
    expect(mocks.eqs).toContainEqual(['empresa_id', 'emp-do-credito']);
    expect(mocks.eqs).not.toContainEqual(['empresa_id', 'emp-do-auth']);
    expect(invalidar).toHaveBeenCalledWith({
      queryKey: ['elisao-creditos-auditoria', 'emp-do-credito'],
    });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['elisao_auditoria', 'emp-do-credito'] });
  });

  it('falha com mensagem clara quando nenhuma linha é atualizada', async () => {
    mocks.resultado = { data: [], error: null };
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAplicarRegraCreditoElisao(), { wrapper });

    result.current.mutate({ id: 'c1', empresaId: 'emp-do-credito', aplicacao });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Crédito já decidido ou não encontrado.');
  });
});
