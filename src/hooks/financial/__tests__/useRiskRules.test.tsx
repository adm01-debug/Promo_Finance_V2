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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Imports (após os mocks)
import {
  useCreateRiskRule,
  useDeleteRiskRule,
  useRiskRules,
  useUpdateRiskRule,
  validarCondicao,
} from '../useRiskRules';

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('useRiskRules', () => {
  beforeEach(() => {
    chamadas.length = 0;
    respostas = [];
  });

  it('lê risk_rules filtrando pela empresa', async () => {
    respostas = [{ data: [{ id: 'r1', name: 'Atraso' }], error: null }];
    const { result } = renderHook(() => useRiskRules('emp-1'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].table).toBe('risk_rules');
    expect(chamadas[0].eq).toEqual([{ col: 'empresa_id', val: 'emp-1' }]);
    expect(chamadas[0].orders.map((o) => o.col)).toEqual(['created_at']);
    expect(result.current.data).toHaveLength(1);
  });

  it('não consulta sem empresa ativa', () => {
    renderHook(() => useRiskRules(null), { wrapper: wrapper() });
    expect(chamadas).toHaveLength(0);
  });

  it('propaga o erro do banco em vez de devolver lista vazia', async () => {
    respostas = [{ data: null, error: new Error('permission denied') }];
    const { result } = renderHook(() => useRiskRules('emp-1'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('cria com empresa_id da empresa ativa', async () => {
    respostas = [{ data: [{ id: 'novo' }], error: null }];
    const { result } = renderHook(() => useCreateRiskRule('emp-1'), { wrapper: wrapper() });

    result.current.mutate({
      name: 'Atraso',
      description: null,
      condition: { dias: 30 },
      score_impact: -50,
      is_active: true,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const payload = (chamadas[0].insert as Record<string, unknown>[])[0];
    expect(payload).toMatchObject({
      empresa_id: 'emp-1',
      name: 'Atraso',
      condition: { dias: 30 },
      score_impact: -50,
    });
  });

  it('falha ao criar quando a RLS barra (zero linhas, sem erro)', async () => {
    respostas = [{ data: [], error: null }];
    const { result } = renderHook(() => useCreateRiskRule('emp-1'), { wrapper: wrapper() });

    result.current.mutate({
      name: 'x',
      description: null,
      condition: { a: 1 },
      score_impact: 1,
      is_active: true,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/Sem permissão para criar/);
  });

  it('atualiza pelo id e falha se nada foi alterado', async () => {
    respostas = [{ data: [{ id: 'r1' }], error: null }];
    const { result } = renderHook(() => useUpdateRiskRule(), { wrapper: wrapper() });

    result.current.mutate({ id: 'r1', is_active: false });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].update).toEqual({ is_active: false });
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'r1' }]);

    respostas = [{ data: [], error: null }];
    const falha = renderHook(() => useUpdateRiskRule(), { wrapper: wrapper() });
    falha.result.current.mutate({ id: 'r1', is_active: true });
    await waitFor(() => expect(falha.result.current.isError).toBe(true));
  });

  it('exclui pelo id', async () => {
    respostas = [{ data: [{ id: 'r9' }], error: null }];
    const { result } = renderHook(() => useDeleteRiskRule(), { wrapper: wrapper() });

    result.current.mutate('r9');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].deleted).toBe(true);
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'r9' }]);
  });
});

describe('validarCondicao', () => {
  it('aceita objeto JSON não vazio', () => {
    expect(validarCondicao('{"campo":"dias","op":">","valor":30}')).toEqual({
      ok: true,
      valor: { campo: 'dias', op: '>', valor: 30 },
    });
  });

  it.each([
    ['', /Informe/],
    ['{quebrado', /não é um JSON válido/],
    ['[1,2]', /objeto JSON/],
    ['42', /objeto JSON/],
    ['null', /objeto JSON/],
    ['{}', /vazio/],
  ])('recusa %j', (texto, erro) => {
    const r = validarCondicao(texto);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(erro);
  });
});
