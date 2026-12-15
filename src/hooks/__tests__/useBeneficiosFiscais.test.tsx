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
  mensagemErroBeneficio,
  useAtualizarBeneficioFiscal,
  useBeneficiosFiscais,
  useCriarBeneficioFiscal,
  useExcluirBeneficioFiscal,
} from '../useBeneficiosFiscais';

function criarWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

const input = {
  codigo: 'SP-CRED-01',
  nome: 'Crédito presumido SP',
  uf: 'SP' as const,
  tipo: 'CREDITO_PRESUMIDO' as const,
  descricao: null,
  percentual: 0.07,
  criterios: {},
  base_legal: 'RICMS/SP art. 1',
  vigente_de: '2026-01-01',
  vigente_ate: null,
};

describe('useBeneficiosFiscais', () => {
  beforeEach(() => {
    chamadas.length = 0;
    respostas = [];
  });

  it('lista da tabela, ordenada por UF e código, normalizando numeric em string', async () => {
    respostas = [{ data: [{ ...input, id: 'a', percentual: '0.0700' }], error: null }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useBeneficiosFiscais(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0]).toMatchObject({ table: 'beneficios_fiscais', orders: ['uf', 'codigo'] });
    expect(result.current.data?.[0].percentual).toBe(0.07);
  });

  it('expõe o erro da consulta', async () => {
    respostas = [{ data: null, error: { message: 'falhou' } }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useBeneficiosFiscais(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('criar grava o payload e invalida o catálogo e a consulta rápida', async () => {
    respostas = [{ data: [{ id: 'novo' }], error: null }];
    const { wrapper, invalidate } = criarWrapper();
    const { result } = renderHook(() => useCriarBeneficioFiscal(), { wrapper });
    result.current.mutate(input);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0].insert).toEqual([input]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['beneficios-fiscais'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['consulta-tributaria'] });
  });

  it('criar com código duplicado (23505) mostra mensagem de negócio', async () => {
    respostas = [{ data: null, error: { code: '23505', message: 'duplicate key' } }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useCriarBeneficioFiscal(), { wrapper });
    result.current.mutate(input);
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Já existe um benefício fiscal com este código.');
  });

  it('criar barrado por RLS (zero linhas) falha em vez de reportar sucesso', async () => {
    respostas = [{ data: [], error: null }];
    const { wrapper, invalidate } = criarWrapper();
    const { result } = renderHook(() => useCriarBeneficioFiscal(), { wrapper });
    result.current.mutate(input);
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/Sem permissão/);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('atualizar filtra por id e falha quando a RLS barra (zero linhas)', async () => {
    respostas = [{ data: [], error: null }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useAtualizarBeneficioFiscal(), { wrapper });
    result.current.mutate({ id: 'a', vigente_ate: '2026-12-07' });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(chamadas[0].eq).toEqual([{ col: 'id', val: 'a' }]);
    expect(chamadas[0].update).toMatchObject({ vigente_ate: '2026-12-07' });
    expect(result.current.error?.message).toMatch(/Sem permissão/);
  });

  it('excluir remove por id e invalida o catálogo', async () => {
    respostas = [{ data: [{ id: 'a' }], error: null }];
    const { wrapper, invalidate } = criarWrapper();
    const { result } = renderHook(() => useExcluirBeneficioFiscal(), { wrapper });
    result.current.mutate('a');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas[0]).toMatchObject({ deleted: true, eq: [{ col: 'id', val: 'a' }] });
    expect(invalidate).toHaveBeenCalled();
  });

  it('excluir barrado por RLS (zero linhas) falha', async () => {
    respostas = [{ data: [], error: null }];
    const { wrapper } = criarWrapper();
    const { result } = renderHook(() => useExcluirBeneficioFiscal(), { wrapper });
    result.current.mutate('a');
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/Sem permissão/);
  });

  it('mensagemErroBeneficio traduz 23514 e preserva as demais', () => {
    expect(mensagemErroBeneficio({ code: '23514', message: 'x' })).toMatch(/violam uma regra/);
    expect(mensagemErroBeneficio({ message: 'outra' })).toBe('outra');
  });
});
