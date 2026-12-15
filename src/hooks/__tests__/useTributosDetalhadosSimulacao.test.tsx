import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

import { useTributosDetalhadosSimulacao } from '../useTributosDetalhadosSimulacao';

const filtros: Array<[string, unknown]> = [];
let resposta: { data: unknown; error: { message: string } | null };

function consulta() {
  const api = {
    select: vi.fn(() => api),
    eq: vi.fn((col: string, val: unknown) => {
      filtros.push([col, val]);
      return api;
    }),
    then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      Promise.resolve(resposta).then(ok, ko),
  };
  return api;
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const linha = (id: string, tributo: string, sistema: string, ordem: number) => ({
  id,
  tributo,
  regime: 'SIMPLES',
  base_calculo: 1000,
  aliquota: 0.1,
  valor_apurado: 100,
  creditos: 0,
  base_legal: 'LC',
  memoria_calculo: { sistema, ordem },
});

beforeEach(() => {
  filtros.length = 0;
  mockFrom.mockReset();
  mockFrom.mockImplementation(() => consulta());
  resposta = { data: [], error: null };
});

describe('useTributosDetalhadosSimulacao', () => {
  it('filtra por simulacao_id e empresa_id e devolve as linhas agrupadas por lado', async () => {
    resposta = {
      data: [linha('b', 'CBS', 'reforma', 1), linha('a', 'DAS', 'atual', 1)],
      error: null,
    };
    const { result } = renderHook(() => useTributosDetalhadosSimulacao('sim-1', 'emp-1'), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFrom).toHaveBeenCalledWith('simulacao_tributos_detalhados');
    expect(filtros).toEqual([
      ['simulacao_id', 'sim-1'],
      ['empresa_id', 'emp-1'],
    ]);
    expect(result.current.data?.map((g) => g.sistema)).toEqual(['atual', 'reforma']);
  });

  it('cenario antigo sem linhas devolve lista vazia (nao erro)', async () => {
    const { result } = renderHook(() => useTributosDetalhadosSimulacao('sim-1', 'emp-1'), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });

  it('propaga o erro do banco', async () => {
    resposta = { data: null, error: { message: 'permission denied' } };
    const { result } = renderHook(() => useTributosDetalhadosSimulacao('sim-1', 'emp-1'), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as { message: string }).message).toBe('permission denied');
  });

  it('nao consulta sem simulacao, sem empresa ou desabilitado', () => {
    renderHook(() => useTributosDetalhadosSimulacao(undefined, 'emp-1'), { wrapper });
    renderHook(() => useTributosDetalhadosSimulacao('sim-1', undefined), { wrapper });
    renderHook(() => useTributosDetalhadosSimulacao('sim-1', 'emp-1', false), { wrapper });
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
