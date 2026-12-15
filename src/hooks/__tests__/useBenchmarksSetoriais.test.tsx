import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

interface Chamada {
  table: string;
  select?: string;
  orders: string[];
  eq: { col: string; val: unknown }[];
  insert?: unknown;
  update?: unknown;
  deleted?: boolean;
}

const chamadas: Chamada[] = [];
let respostas: { data: unknown; error: unknown }[] = [];

function makeBuilder(table: string) {
  const chamada: Chamada = { table, orders: [], eq: [] };
  chamadas.push(chamada);
  const chain: Record<string, unknown> = {
    select: (cols?: string) => {
      chamada.select = cols;
      return chain;
    },
    order: (col: string) => {
      chamada.orders.push(col);
      return chain;
    },
    eq: (col: string, val: unknown) => {
      chamada.eq.push({ col, val });
      return chain;
    },
    insert: (payload: unknown) => {
      chamada.insert = payload;
      return chain;
    },
    update: (payload: unknown) => {
      chamada.update = payload;
      return chain;
    },
    delete: () => {
      chamada.deleted = true;
      return chain;
    },
    then: (resolve: (v: unknown) => unknown) =>
      Promise.resolve(respostas.shift() ?? { data: [], error: null }).then(resolve),
  };
  return chain;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (t: string) => makeBuilder(t) },
}));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Imports (após os mocks)
import {
  mensagemErroBenchmark,
  useAtualizarBenchmarkSetorial,
  useBenchmarksSetoriais,
  useCriarBenchmarkSetorial,
  useExcluirBenchmarkSetorial,
} from '../useBenchmarksSetoriais';

function criarWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

const input = {
  setor: 'Comércio Varejista',
  cnae_prefix: '47',
  regime: 'lucro_presumido' as const,
  carga_media_pct: 11.3,
  carga_p25_pct: null,
  mediana: null,
  carga_p75_pct: null,
  vigencia_inicio: '2026-01-01',
  vigencia_fim: null,
  fonte: null,
};

describe('useBenchmarksSetoriais', () => {
  beforeEach(() => {
    chamadas.length = 0;
    respostas = [];
  });

  it('lista da tabela, ordenada, normalizando numeric em string', async () => {
    respostas = [{ data: [{ ...input, id: 'a', carga_media_pct: '11.300' }], error: null }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useBenchmarksSetoriais(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0]).toMatchObject({
      table: 'benchmarks_setoriais',
      orders: ['cnae_prefix', 'regime', 'vigencia_inicio'],
    });
    expect(result.current.data?.[0].carga_media_pct).toBe(11.3);
  });

  it('expõe o erro da consulta', async () => {
    respostas = [{ data: null, error: { message: 'falhou' } }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useBenchmarksSetoriais(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('criar grava com indicador padrão e invalida a lista', async () => {
    respostas = [{ data: [{ id: 'novo' }], error: null }];
    const { wrapper, invalidate } = criarWrapper();
    const { result } = renderHook(() => useCriarBenchmarkSetorial(), { wrapper });
    result.current.mutate(input);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].insert).toEqual([{ ...input, indicador: 'carga_tributaria_total' }]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['benchmarks-setoriais'] });
  });

  it('criar duplicado (23505) mostra mensagem de negócio', async () => {
    respostas = [{ data: null, error: { code: '23505', message: 'duplicate key' } }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useCriarBenchmarkSetorial(), { wrapper });
    result.current.mutate(input);
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(
      'Já existe um benchmark para este CNAE, regime e início de vigência.'
    );
  });

  it('atualizar filtra por id e falha quando a RLS barra (zero linhas)', async () => {
    respostas = [{ data: [], error: null }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useAtualizarBenchmarkSetorial(), { wrapper });
    result.current.mutate({ id: 'a', vigencia_fim: '2026-12-07' });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'a' }]);
    expect(chamadas[0].update).toMatchObject({ vigencia_fim: '2026-12-07' });
    expect(result.current.error?.message).toMatch(/Sem permissão/);
  });

  it('excluir remove por id e invalida a lista', async () => {
    respostas = [{ data: [{ id: 'a' }], error: null }];
    const { wrapper, invalidate } = criarWrapper();
    const { result } = renderHook(() => useExcluirBenchmarkSetorial(), { wrapper });
    result.current.mutate('a');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0]).toMatchObject({ deleted: true, eq: [{ col: 'id', val: 'a' }] });
    expect(invalidate).toHaveBeenCalled();
  });

  it('mensagemErroBenchmark traduz 23514 e preserva as demais', () => {
    expect(mensagemErroBenchmark({ code: '23514', message: 'x' })).toMatch(/violam uma regra/);
    expect(mensagemErroBenchmark({ message: 'outra' })).toBe('outra');
  });
});
