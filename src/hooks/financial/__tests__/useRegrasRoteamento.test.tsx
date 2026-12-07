import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

interface Chamada {
  table: string;
  select?: string;
  orders: { col: string; opts?: unknown }[];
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
    order: (col: string, opts?: unknown) => {
      chamada.orders.push({ col, opts });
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
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Imports (após os mocks)
import {
  lerCondicoes,
  useCreateRegraRoteamento,
  useDeleteRegraRoteamento,
  useRegrasRoteamento,
  useUpdateRegraRoteamento,
} from '../useRegrasRoteamento';

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('useRegrasRoteamento', () => {
  beforeEach(() => {
    chamadas.length = 0;
    respostas = [];
  });

  it('lê a tabela real ordenada por prioridade', async () => {
    respostas = [{ data: [{ id: 'r1', nome: 'Fallback', prioridade: 3 }], error: null }];
    const { result } = renderHook(() => useRegrasRoteamento(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].table).toBe('regras_roteamento_financeiro');
    expect(chamadas[0].orders.map((o) => o.col)).toEqual(['prioridade', 'created_at']);
    expect(chamadas[0].eq).toHaveLength(0);
    expect(result.current.data).toHaveLength(1);
  });

  it('filtra por empresa quando o escopo não é "all"', async () => {
    respostas = [{ data: [], error: null }];
    const { result } = renderHook(() => useRegrasRoteamento('emp-1'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].eq).toEqual([{ col: 'empresa_id', val: 'emp-1' }]);
  });

  it('propaga o erro do banco em vez de devolver lista vazia', async () => {
    respostas = [{ data: null, error: new Error('permission denied') }];
    const { result } = renderHook(() => useRegrasRoteamento(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('grava ativo e ativa com o mesmo valor ao criar', async () => {
    respostas = [{ data: null, error: null }];
    const { result } = renderHook(() => useCreateRegraRoteamento(), { wrapper: wrapper() });

    result.current.mutate({
      empresa_id: 'emp-1',
      nome: 'Nova',
      conta_bancaria_id: 'cb-1',
      prioridade: 2,
      ativo: false,
      condicoes: [{ campo: 'uf', operador: 'in', valor: ['SP'] }],
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const payload = (chamadas[0].insert as Record<string, unknown>[])[0];
    expect(payload.ativo).toBe(false);
    expect(payload.ativa).toBe(false);
    expect(payload.conta_bancaria_id).toBe('cb-1');
    expect(payload.condicoes).toEqual([{ campo: 'uf', operador: 'in', valor: ['SP'] }]);
  });

  it('espelha ativo em ativa ao atualizar e filtra pelo id', async () => {
    respostas = [{ data: null, error: null }];
    const { result } = renderHook(() => useUpdateRegraRoteamento(), { wrapper: wrapper() });

    result.current.mutate({ id: 'r1', ativo: true });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].update).toEqual({ ativo: true, ativa: true });
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'r1' }]);
  });

  it('exclui pelo id', async () => {
    respostas = [{ data: null, error: null }];
    const { result } = renderHook(() => useDeleteRegraRoteamento(), { wrapper: wrapper() });

    result.current.mutate('r9');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].deleted).toBe(true);
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'r9' }]);
  });
});

describe('lerCondicoes', () => {
  it('ignora formato inesperado no JSONB', () => {
    expect(lerCondicoes(null)).toEqual([]);
    expect(lerCondicoes('nao-e-array' as never)).toEqual([]);
    expect(lerCondicoes([{ campo: 'valor' } as never, 42 as never, null as never])).toEqual([]);
  });

  it('normaliza as condições gravadas em produção', () => {
    expect(
      lerCondicoes([
        { campo: 'valor', operador: '>', valor: 10000 },
        { campo: 'uf', operador: 'in', valor: ['SP', 'RJ'] },
      ] as never)
    ).toEqual([
      { campo: 'valor', operador: '>', valor: 10000 },
      { campo: 'uf', operador: 'in', valor: ['SP', 'RJ'] },
    ]);
  });
});
