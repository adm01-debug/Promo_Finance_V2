import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSituacaoCadastral } from '../useSituacaoCadastral';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useSituacaoCadastral', () => {
  beforeEach(() => mocks.invoke.mockReset());

  it('nao consulta enquanto o CNPJ nao tem 14 digitos', () => {
    renderHook(() => useSituacaoCadastral('12.345.678'), { wrapper });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('le so do cache e devolve a situacao conhecida', async () => {
    mocks.invoke.mockResolvedValue({
      data: { data: { situacaoCadastral: 'Baixada' }, cached_at: '2026-12-01T10:00:00.000Z' },
      error: null,
    });
    const { result } = renderHook(() => useSituacaoCadastral('12.345.678/0001-99'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mocks.invoke).toHaveBeenCalledWith('cnpja-lookup', {
      body: { cnpj: '12345678000199', somenteCache: true },
    });
    expect(result.current.data).toEqual({
      situacao: 'Baixada',
      consultadoEm: '2026-12-01T10:00:00.000Z',
    });
  });

  it('sem cache fica nulo em vez de consultar o provedor', async () => {
    mocks.invoke.mockResolvedValue({ data: { data: null, sem_cache: true }, error: null });
    const { result } = renderHook(() => useSituacaoCadastral('12345678000199'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it('erro da funcao vira nulo, sem quebrar a tela', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error('boom') });
    const { result } = renderHook(() => useSituacaoCadastral('12345678000199'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
