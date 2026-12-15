import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-051 — o realtime de alertas_tributarios respeita o escopo de empresa.
 * Sem escopo, nenhum canal; com escopo, INSERT de outra empresa não gera
 * toast nem entra em `alertas` (e, por tabela, no selo de críticos).
 */

type Handler = (payload: { new: Record<string, unknown> }) => void;

const { canais, toast } = vi.hoisted(() => ({
  canais: [] as { handlers: Record<string, Handler> }[],
  toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const from = () => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order']) q[m] = () => q;
    q.then = (r: (v: unknown) => unknown) => r({ data: [], error: null });
    return q;
  };
  return {
    supabase: {
      from,
      channel: () => {
        const canal = {
          handlers: {} as Record<string, Handler>,
          on: (_t: string, cfg: { event: string }, h: Handler) => {
            canal.handlers[cfg.event] = h;
            return canal;
          },
          subscribe: () => canal,
        };
        canais.push(canal);
        return canal;
      },
      removeChannel: () => undefined,
    },
  };
});

vi.mock('sonner', () => ({ toast }));

const { useAlertasTributarios } = await import('@/hooks/useAlertasTributarios');

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const alerta = (id: string, empresa_id: string) => ({
  id,
  empresa_id,
  tipo: 'vencimento_darf',
  titulo: `Alerta ${id}`,
  mensagem: 'm',
  prioridade: 'critica',
  lido: false,
  resolvido: false,
  created_at: '2026-12-01T00:00:00Z',
});

describe('useAlertasTributarios — realtime com escopo (E-051)', () => {
  beforeEach(() => {
    canais.length = 0;
    vi.clearAllMocks();
  });

  it('sem empresa, não assina o canal', () => {
    renderHook(() => useAlertasTributarios(undefined), { wrapper });
    expect(canais).toHaveLength(0);
  });

  it('ignora INSERT de empresa fora do escopo e aceita o da empresa do escopo', () => {
    const { result } = renderHook(() => useAlertasTributarios('emp-a'), { wrapper });
    const insert = canais.at(-1)!.handlers.INSERT;

    act(() => insert({ new: alerta('x', 'emp-b') }));
    expect(toast.error).not.toHaveBeenCalled();
    expect(result.current.alertas).toHaveLength(0);

    act(() => insert({ new: alerta('y', 'emp-a') }));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(result.current.alertas.map((a) => a.id)).toEqual(['y']);
  });

  it('alerta realtime de escopo anterior sai da lista ao trocar de empresa', () => {
    const { result, rerender } = renderHook(({ e }) => useAlertasTributarios(e), {
      wrapper,
      initialProps: { e: 'emp-a' },
    });
    act(() => canais.at(-1)!.handlers.INSERT({ new: alerta('y', 'emp-a') }));
    expect(result.current.alertas).toHaveLength(1);

    rerender({ e: 'emp-b' });
    expect(result.current.alertas).toHaveLength(0);
  });
});
