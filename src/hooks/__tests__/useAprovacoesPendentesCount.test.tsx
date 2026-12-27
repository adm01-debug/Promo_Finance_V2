// ============================================
// TESTES — useAprovacoesPendentesCount (etapas 170 e 171)
// ============================================
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

type StatusCb = (status: string) => void;

const mocks = vi.hoisted(() => ({
  changeHandler: null as null | (() => void),
  statusCb: null as null | ((status: string) => void),
  removeChannel: vi.fn(),
  channel: vi.fn(),
  count: 0 as number | null,
  countCalls: 0,
}));

function criarChannel() {
  const channel: any = {
    on: vi.fn((_tipo: string, _filtro: unknown, handler: () => void) => {
      mocks.changeHandler = handler;
      return channel;
    }),
    subscribe: vi.fn((cb?: StatusCb) => {
      mocks.statusCb = cb ?? null;
      return channel;
    }),
  };
  return channel;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: () => ({
        eq: () => {
          mocks.countCalls += 1;
          const valor = mocks.count;
          return Promise.resolve({ count: valor, error: null });
        },
      }),
    })),
    channel: (...args: unknown[]) => {
      mocks.channel(...args);
      return criarChannel();
    },
    removeChannel: mocks.removeChannel,
  },
}));

import { useAprovacoesPendentesCount } from '../useAprovacoesPendentesCount';

/** Com fake timers, waitFor real nunca avança: drena microtasks manualmente. */
async function drenar() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

describe('useAprovacoesPendentesCount', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.count = 1;
    mocks.countCalls = 0;
    mocks.changeHandler = null;
    mocks.statusCb = null;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('etapa 170: o valor da query é refletido após um evento realtime', async () => {
    const { result } = renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();
    expect(result.current.count).toBe(1);

    mocks.count = 4;
    await act(async () => {
      mocks.changeHandler?.();
    });
    await drenar();
    expect(result.current.count).toBe(4);
  });

  it('etapa 170: o valor exibido é sempre o da query, nunca um contador paralelo', async () => {
    const { result, unmount } = renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();
    expect(result.current.count).toBe(1);

    // Um evento realtime seguido de queda do canal: antes do fix o badge congelava
    // no número do último evento. Aqui ele acompanha o dado da query.
    await act(async () => {
      mocks.changeHandler?.();
    });
    mocks.count = 7;
    unmount();

    const segundo = renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();
    expect(segundo.result.current.count).toBe(7);
  });

  it('etapa 171: CHANNEL_ERROR remove o canal e reassina uma vez após o backoff', async () => {
    renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();
    expect(mocks.statusCb).not.toBeNull();
    expect(mocks.channel).toHaveBeenCalledTimes(1);

    await act(async () => {
      mocks.statusCb?.('CHANNEL_ERROR');
    });
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
    expect(mocks.channel).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(mocks.channel).toHaveBeenCalledTimes(2);
  });

  it('etapa 171: SUBSCRIBED não reassina', async () => {
    renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();
    expect(mocks.statusCb).not.toBeNull();

    await act(async () => {
      mocks.statusCb?.('SUBSCRIBED');
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(mocks.channel).toHaveBeenCalledTimes(1);
    expect(mocks.removeChannel).not.toHaveBeenCalled();
  });

  it('CLOSED disparado dentro de removeChannel não vira recursão', async () => {
    mocks.removeChannel.mockImplementation(() => mocks.statusCb?.('CLOSED'));
    renderHook(() => useAprovacoesPendentesCount(), { wrapper });
    await drenar();

    await act(async () => {
      expect(() => mocks.statusCb?.('CHANNEL_ERROR')).not.toThrow();
    });
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
    mocks.removeChannel.mockReset();
  });
});
