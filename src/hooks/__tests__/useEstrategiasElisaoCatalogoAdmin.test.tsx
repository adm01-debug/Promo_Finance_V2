import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, toast } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast }));

import {
  ESTRATEGIAS_ELISAO_KEY,
  useEstrategiasElisaoCatalogoAdmin,
} from '../useEstrategiasElisaoCatalogoAdmin';

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

/** Cadeia thenable: registra cada chamada e resolve com { data, error }. */
function montaCliente(data: unknown, error: unknown = null) {
  const chamadas: { metodo: string; args: unknown[] }[] = [];
  mockFrom.mockImplementation((tabela: string) => {
    chamadas.push({ metodo: 'from', args: [tabela] });
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'insert', 'update', 'delete', 'eq']) {
      chain[m] = vi.fn((...args: unknown[]) => {
        chamadas.push({ metodo: m, args });
        return chain;
      });
    }
    chain.then = (r: (v: unknown) => unknown) => Promise.resolve({ data, error }).then(r);
    return chain;
  });
  return chamadas;
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe('useEstrategiasElisaoCatalogoAdmin', () => {
  it('lista de estrategias_elisao (não do catálogo do motor), ordenada por código', async () => {
    const chamadas = montaCliente([{ id: '1', codigo: 'A' }]);
    const { result } = renderHook(() => useEstrategiasElisaoCatalogoAdmin(), { wrapper });
    await waitFor(() => expect(result.current.lista.data).toHaveLength(1));
    expect(chamadas[0]).toEqual({ metodo: 'from', args: ['estrategias_elisao'] });
    expect(chamadas).toContainEqual({ metodo: 'order', args: ['codigo'] });
  });

  it('expõe erro de consulta', async () => {
    montaCliente(null, { message: 'falhou' });
    const { result } = renderHook(() => useEstrategiasElisaoCatalogoAdmin(), { wrapper });
    await waitFor(() => expect(result.current.lista.isError).toBe(true));
  });

  it('criar insere, invalida o cache e avisa', async () => {
    const chamadas = montaCliente([]);
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useEstrategiasElisaoCatalogoAdmin(), { wrapper });
    await act(() => result.current.criar.mutateAsync({ codigo: 'X', nome: 'X' }));
    expect(chamadas).toContainEqual({ metodo: 'insert', args: [{ codigo: 'X', nome: 'X' }] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ESTRATEGIAS_ELISAO_KEY });
    expect(toast.success).toHaveBeenCalledWith('Estratégia criada');
  });

  it('atualizar, alternarAtivo e excluir filtram pelo id', async () => {
    const chamadas = montaCliente([]);
    const { result } = renderHook(() => useEstrategiasElisaoCatalogoAdmin(), { wrapper });
    await act(() =>
      result.current.atualizar.mutateAsync({ id: 'a', payload: { codigo: 'X', nome: 'N' } })
    );
    await act(() => result.current.alternarAtivo.mutateAsync({ id: 'b', ativo: false }));
    await act(() => result.current.excluir.mutateAsync('c'));
    expect(chamadas).toContainEqual({ metodo: 'update', args: [{ ativo: false }] });
    expect(chamadas).toContainEqual({ metodo: 'delete', args: [] });
    for (const id of ['a', 'b', 'c']) {
      expect(chamadas).toContainEqual({ metodo: 'eq', args: ['id', id] });
    }
    expect(toast.success).toHaveBeenCalledWith('Estratégia desativada');
    expect(toast.success).toHaveBeenCalledWith('Estratégia excluída');
  });

  it('traduz código duplicado (23505) e falta de permissão (42501)', async () => {
    montaCliente(null, { code: '23505', message: 'dup' });
    const { result } = renderHook(() => useEstrategiasElisaoCatalogoAdmin(), { wrapper });
    await act(async () => {
      await result.current.criar.mutateAsync({ codigo: 'X', nome: 'X' }).catch(() => undefined);
    });
    expect(toast.error).toHaveBeenCalledWith(
      'Erro ao criar estratégia: Já existe uma estratégia com este código.'
    );

    montaCliente(null, { code: '42501', message: 'rls' });
    await act(async () => {
      await result.current.excluir.mutateAsync('c').catch(() => undefined);
    });
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('apenas administradores'));
  });
});
