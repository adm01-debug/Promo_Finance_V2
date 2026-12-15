import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-045 — o realtime de `alertas` (Header/sidebar) respeita a empresa ativa:
 * sem empresa não assina; com empresa filtra `empresa_id` no servidor e
 * descarta payload de outra empresa (sem toast).
 */

type Handler = (payload: { new: Record<string, unknown> }) => void;
type Cfg = { event: string; table: string; filter?: string };
type Canal = { cfg?: Cfg; handler?: Handler; on: unknown; subscribe: unknown };

const { canais, toast, empresa } = vi.hoisted(() => ({
  canais: [] as Canal[],
  toast: { error: vi.fn(), info: vi.fn() },
  empresa: { atual: 'empresa-a' as string | null },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: () => {
      const canal: Canal = {
        on: (_t: string, cfg: Cfg, h: Handler) => {
          canal.cfg = cfg;
          canal.handler = h;
          return canal;
        },
        subscribe: () => canal,
      };
      canais.push(canal);
      return canal;
    },
    removeChannel: () => undefined,
  },
}));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: empresa.atual }),
}));
vi.mock('sonner', () => ({ toast }));

const { useRealtimeAlertas } = await import('@/hooks/useRealtimeAlertas');

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  canais.length = 0;
  vi.clearAllMocks();
  empresa.atual = 'empresa-a';
});

describe('useRealtimeAlertas (E-045)', () => {
  it('sem empresa ativa não assina canal', () => {
    empresa.atual = null;
    renderHook(() => useRealtimeAlertas(), { wrapper });
    expect(canais).toHaveLength(0);
  });

  it('filtra o canal pela empresa ativa', () => {
    renderHook(() => useRealtimeAlertas(), { wrapper });
    expect(canais).toHaveLength(1);
    expect(canais[0].cfg).toMatchObject({
      event: 'INSERT',
      table: 'alertas',
      filter: 'empresa_id=eq.empresa-a',
    });
  });

  it('payload de outra empresa não gera toast; da empresa ativa gera', () => {
    renderHook(() => useRealtimeAlertas(), { wrapper });
    canais[0].handler?.({ new: { empresa_id: 'empresa-b', titulo: 'De B', prioridade: 'baixa' } });
    expect(toast.info).not.toHaveBeenCalled();

    canais[0].handler?.({ new: { empresa_id: 'empresa-a', titulo: 'De A', prioridade: 'baixa' } });
    expect(toast.info).toHaveBeenCalledWith('De A', expect.anything());
  });
});
