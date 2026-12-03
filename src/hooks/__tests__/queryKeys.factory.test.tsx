import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-046 / E-047 / E-049 — fábrica única de queryKeys.
 *
 * - E-046: o prefetch do boot grava a projeção mínima de empresas numa chave
 *   própria; `useEmpresas()` (select('*')) não recebe objetos sem campos.
 * - E-047: criar/editar centro de custo invalida TODAS as chaves do domínio
 *   (select, mínima, lista por empresa), não só a do cadastro.
 * - E-049: o prefetch acerta a chave que os consumidores leem (antes gravava
 *   em `['contas-bancarias']`/`['centros-custo']`, que ninguém lia).
 */

const { from, selects, getSession } = vi.hoisted(() => ({
  from: vi.fn(),
  selects: [] as { tabela: string; colunas: string }[],
  getSession: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from, auth: { getSession } },
}));
vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq']) q[m] = () => q;
      q.then = (r: (v: unknown) => unknown) => r({ data: [], error: null });
      return q;
    },
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-a' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const linhasPorTabela: Record<string, unknown[]> = {
  empresas: [{ id: 'e1', razao_social: 'A', nome_fantasia: 'A', cnpj: '1', ativo: true }],
  centros_custo: [{ id: 'cc1', nome: 'CC', codigo: '01', ativo: true }],
};

function montarFrom() {
  from.mockImplementation((tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ['eq', 'order', 'limit']) q[m] = () => q;
    q.select = (colunas: string) => {
      selects.push({ tabela, colunas });
      return q;
    };
    q.insert = () => q;
    q.single = () => q;
    q.then = (r: (v: unknown) => unknown) =>
      r({ data: linhasPorTabela[tabela] ?? [], error: null });
    return q;
  });
}

const { queryKeys } = await import('@/lib/query-keys');
const { usePrefetchCriticalData } = await import('@/hooks/useOptimizedQueries');
const { useEmpresas, useCentrosCusto, useContasBancarias } =
  await import('@/hooks/financial/useEmpresasConfig');
const { useCriarCentroCusto } = await import('@/hooks/useCentrosCusto');

function criarCliente() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}
function wrapperDe(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  selects.length = 0;
  montarFrom();
  getSession.mockResolvedValue({ data: { session: { access_token: 't' } } });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify([{ id: 'cb1', banco: 'X' }]), { status: 200 }))
  );
});

describe('E-049 prefetch do boot acerta a chave dos consumidores', () => {
  it('contas bancárias e centros de custo: consumidor lê do cache, sem nova busca', async () => {
    const client = criarCliente();
    renderHook(() => usePrefetchCriticalData(), { wrapper: wrapperDe(client) });

    await waitFor(() => {
      expect(client.getQueryData(queryKeys.contasBancarias.list())).toBeDefined();
      expect(client.getQueryData(queryKeys.centrosCusto.list())).toBeDefined();
    });
    const fetchesAntes = vi.mocked(fetch).mock.calls.length;
    const selectsCentrosAntes = selects.filter((s) => s.tabela === 'centros_custo').length;

    const contas = renderHook(() => useContasBancarias(), { wrapper: wrapperDe(client) });
    const centros = renderHook(() => useCentrosCusto(), { wrapper: wrapperDe(client) });

    await waitFor(() => expect(contas.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(centros.result.current.isSuccess).toBe(true));
    expect(contas.result.current.data?.[0]).toMatchObject({ id: 'cb1', regras: [] });
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetchesAntes);
    expect(selects.filter((s) => s.tabela === 'centros_custo').length).toBe(selectsCentrosAntes);
  });
});

describe('E-046 prefetch de empresas não contamina useEmpresas()', () => {
  it('prefetch grava a projeção mínima em outra chave; useEmpresas busca select("*")', async () => {
    const client = criarCliente();
    renderHook(() => usePrefetchCriticalData(), { wrapper: wrapperDe(client) });
    await waitFor(() => expect(client.getQueryData(queryKeys.empresas.min())).toBeDefined());
    expect(client.getQueryData(queryKeys.empresas.full())).toBeUndefined();

    const { result } = renderHook(() => useEmpresas(), { wrapper: wrapperDe(client) });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const empresasSelects = selects.filter((s) => s.tabela === 'empresas').map((s) => s.colunas);
    expect(empresasSelects).toContain('id, razao_social, nome_fantasia, cnpj, ativo');
    expect(empresasSelects).toContain('*');
  });
});

describe('E-047 criar centro de custo invalida todos os consumidores', () => {
  it('select, mínima, lista por empresa e cadastro ficam inválidos', async () => {
    const client = criarCliente();
    const chaves = [
      queryKeys.centrosCusto.list(),
      queryKeys.centrosCusto.list('emp-a'),
      queryKeys.centrosCusto.select(),
      queryKeys.centrosCusto.min(),
      queryKeys.centrosCusto.min(true),
      queryKeys.centrosCusto.porCodigo(),
      queryKeys.centrosCusto.todos(),
    ];
    for (const k of chaves) client.setQueryData(k, []);

    const { result } = renderHook(() => useCriarCentroCusto(), { wrapper: wrapperDe(client) });
    await act(async () => {
      await result.current.mutateAsync({ nome: 'Novo', codigo: '99' } as never);
    });

    for (const k of chaves) {
      expect(client.getQueryState(k)?.isInvalidated, JSON.stringify(k)).toBe(true);
    }
  });
});
