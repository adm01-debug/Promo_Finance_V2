import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listaResultado: { data: [] as unknown[], error: null as unknown },
  updateResultado: { data: [] as unknown[], error: null as unknown },
  select: vi.fn(),
  order: vi.fn(),
  update: vi.fn(),
  eqUpdate: vi.fn(),
  isNull: vi.fn(),
  selectUpdate: vi.fn(),
  eqLista: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: (cols: string) => {
        mocks.select(cols);
        return {
          eq: (c: string, v: string) => {
            mocks.eqLista(c, v);
            return { order: (...a: unknown[]) => (mocks.order(...a), mocks.listaResultado) };
          },
        };
      },
      update: (payload: unknown) => {
        mocks.update(payload);
        return {
          eq: (c: string, v: string) => {
            mocks.eqUpdate(c, v);
            return {
              is: (c2: string, v2: unknown) => {
                mocks.isNull(c2, v2);
                return { select: (s: string) => (mocks.selectUpdate(s), mocks.updateResultado) };
              },
            };
          },
        };
      },
    }),
  },
}));

import { useConvitesContador, useRevogarConviteContador } from './useConvitesContador';

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const novoClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listaResultado = { data: [], error: null };
  mocks.updateResultado = { data: [{ id: 'c1' }], error: null };
});

describe('useConvitesContador', () => {
  it('lista por empresa sem pedir token', async () => {
    mocks.listaResultado = { data: [{ id: 'c1' }], error: null };
    const { result } = renderHook(() => useConvitesContador('emp-1'), {
      wrapper: wrapper(novoClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ id: 'c1' }]);
    expect(mocks.eqLista).toHaveBeenCalledWith('empresa_id', 'emp-1');
    const colunas = mocks.select.mock.calls[0][0] as string;
    expect(colunas).not.toMatch(/token/);
  });

  it('não consulta sem empresa ou quando desabilitado', () => {
    const client = novoClient();
    renderHook(() => useConvitesContador('', true), { wrapper: wrapper(client) });
    renderHook(() => useConvitesContador('emp-1', false), { wrapper: wrapper(client) });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it('propaga erro da consulta', async () => {
    mocks.listaResultado = { data: null as never, error: new Error('rls') };
    const { result } = renderHook(() => useConvitesContador('emp-1'), {
      wrapper: wrapper(novoClient()),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useRevogarConviteContador', () => {
  it('atualiza revoked_at e invalida a lista', async () => {
    const client = novoClient();
    const invalidar = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useRevogarConviteContador(), { wrapper: wrapper(client) });
    await result.current.mutateAsync('c1');
    const payload = mocks.update.mock.calls[0][0] as { revoked_at: string; status: string };
    expect(typeof payload.revoked_at).toBe('string');
    expect(payload).not.toHaveProperty('token');
    expect(mocks.eqUpdate).toHaveBeenCalledWith('id', 'c1');
    expect(mocks.isNull).toHaveBeenCalledWith('revoked_at', null);
    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['convites-contador'] })
    );
  });

  it('falha quando a RLS nega (0 linhas)', async () => {
    mocks.updateResultado = { data: [], error: null };
    const { result } = renderHook(() => useRevogarConviteContador(), {
      wrapper: wrapper(novoClient()),
    });
    await expect(result.current.mutateAsync('c1')).rejects.toThrow(/sem permissão/);
  });

  it('propaga erro do banco', async () => {
    mocks.updateResultado = { data: null as never, error: new Error('boom') };
    const { result } = renderHook(() => useRevogarConviteContador(), {
      wrapper: wrapper(novoClient()),
    });
    await expect(result.current.mutateAsync('c1')).rejects.toThrow('boom');
  });
});
