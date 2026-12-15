import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { from, chamadas, resultado } = vi.hoisted(() => ({
  from: vi.fn(),
  chamadas: [] as [string, ...unknown[]][],
  resultado: {
    value: { data: [] as unknown[], error: null as { message: string } | null, count: 0 },
  },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

function montarFrom() {
  from.mockImplementation((tabela: string) => {
    chamadas.push(['from', tabela]);
    const alvo: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'gte', 'lte', 'eq']) {
      alvo[m] = (...args: unknown[]) => {
        chamadas.push([m, ...args]);
        return alvo;
      };
    }
    alvo.range = (...args: unknown[]) => {
      chamadas.push(['range', ...args]);
      return Promise.resolve(resultado.value);
    };
    return alvo;
  });
}

import { useTrilhaDecisoesRegime } from '../useTrilhaDecisoesRegime';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('useTrilhaDecisoesRegime', () => {
  beforeEach(() => {
    chamadas.length = 0;
    resultado.value = { data: [], error: null, count: 0 };
    montarFrom();
  });

  it('lê tax_audit_trail ordenado por data desc e paginado', async () => {
    resultado.value = { data: [{ id: 'a' }], error: null, count: 40 };
    const { result } = renderHook(() => useTrilhaDecisoesRegime({ pagina: 2, porPagina: 25 }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas).toContainEqual(['from', 'tax_audit_trail']);
    expect(chamadas).toContainEqual(['order', 'created_at', { ascending: false }]);
    expect(chamadas).toContainEqual(['range', 25, 49]);
    expect(result.current.data).toEqual({ rows: [{ id: 'a' }], total: 40 });
  });

  it('aplica filtros de período, ação, IA e ordem asc', async () => {
    const { result } = renderHook(
      () =>
        useTrilhaDecisoesRegime({
          inicio: '2026-01-01',
          fim: '2026-01-31',
          acao: 'simulated',
          ia: 'sim',
          ordem: 'asc',
        }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas).toContainEqual(['gte', 'created_at', '2026-01-01T00:00:00']);
    expect(chamadas).toContainEqual(['lte', 'created_at', '2026-01-31T23:59:59']);
    expect(chamadas).toContainEqual(['eq', 'action', 'simulated']);
    expect(chamadas).toContainEqual(['eq', 'is_ai_justified', true]);
    expect(chamadas).toContainEqual(['order', 'created_at', { ascending: true }]);
  });

  it('não filtra ação quando "todas" e filtra IA = não', async () => {
    const { result } = renderHook(() => useTrilhaDecisoesRegime({ acao: 'todas', ia: 'nao' }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas.some((c) => c[0] === 'eq' && c[1] === 'action')).toBe(false);
    expect(chamadas).toContainEqual(['eq', 'is_ai_justified', false]);
  });

  it('propaga erro do PostgREST', async () => {
    resultado.value = { data: [], error: { message: 'permission denied' }, count: 0 };
    const { result } = renderHook(() => useTrilhaDecisoesRegime(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
