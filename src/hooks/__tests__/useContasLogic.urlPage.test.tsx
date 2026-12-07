/**
 * N-021 — ?page= de contas a pagar/receber montado como em produção: a página
 * dentro de um EmpresaScopeProvider (o ProtectedRoute de cada rota monta um).
 *  - o 'sync-financial-filters' que o provider dispara ao montar, com a mesma
 *    empresa, não pode apagar a página da URL (reload, link, Voltar);
 *  - troca real de empresa volta à página 1;
 *  - página além do total é corrigida para a última, sem nova entrada no histórico.
 */
import type { ReactElement } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { EmpresaScopeProvider } from '@/contexts/EmpresaScopeContext';
import { useContasPagarLogic } from '../useContasPagarLogic';
import { useContasReceberLogic } from '../useContasReceberLogic';

// Retornos estáveis entre renders, como os do React Query.
const vinculos = vi.hoisted(() => ({
  data: [
    { empresa_id: 'e1', is_default: true },
    { empresa_id: 'e2', is_default: false },
  ],
  isLoading: false,
}));
vi.mock('@/hooks/useUserEmpresas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserEmpresas')>()),
  useUserEmpresas: () => vinculos,
}));

const paginacao = vi.hoisted(() => {
  const porTotal = new Map<number, unknown>();
  return {
    totalPages: 10,
    resultado(): unknown {
      const t = this.totalPages;
      if (!porTotal.has(t)) {
        porTotal.set(t, {
          data: { data: [], totalCount: t * 10, totalPages: t },
          isLoading: false,
        });
      }
      return porTotal.get(t);
    },
  };
});

vi.mock('@/hooks/useFinancialData', () => {
  const paginated = () => paginacao.resultado();
  const vazio = { data: undefined };
  const mutation = { mutate: () => {}, mutateAsync: async () => {}, isPending: false };
  return {
    useContasPagarPaginated: paginated,
    useContasReceberPaginated: paginated,
    useContasPagar: () => vazio,
    useContasReceber: () => vazio,
    useCentrosCusto: () => vazio,
    useEmpresas: () => vazio,
    useContasBancarias: () => vazio,
    useDeleteContaPagar: () => mutation,
    useUpdateContaPagar: () => mutation,
  };
});

vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacao: () => aprovacao.config,
  useCriarSolicitacaoAprovacao: () => aprovacao.mutation,
}));
const aprovacao = vi.hoisted(() => ({
  config: { data: undefined, isPending: false, isError: false },
  mutation: { mutate: () => {}, mutateAsync: async () => {} },
}));

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'eq', 'in', 'delete', 'update']) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
  return { supabase: { from: () => chain } };
});

let nav: NavigateFunction;

function Url() {
  nav = useNavigate();
  const { pathname, search } = useLocation();
  return <span data-testid="url">{pathname + search}</span>;
}

function PagarProbe() {
  useContasPagarLogic();
  return <Url />;
}

function ReceberProbe() {
  useContasReceberLogic();
  return <Url />;
}

const telas = [
  ['contas a pagar', '/contas-pagar', PagarProbe],
  ['contas a receber', '/contas-receber', ReceberProbe],
] as const;

function montar(Probe: () => ReactElement, entries: string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <QueryClientProvider client={client}>
        <EmpresaScopeProvider>
          <Probe />
        </EmpresaScopeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

const url = () => screen.getByTestId('url').textContent;

// O setup global troca os storages por vi.fn sem memória; aqui o escopo salvo
// precisa ser lido de volta (getCurrentEmpresaId, EmpresaScopeProvider).
function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}
const originalLocal = window.localStorage;
const originalSession = window.sessionStorage;

describe.each(telas)('N-021 — ?page= em %s com EmpresaScopeProvider', (_nome, rota, Probe) => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', { value: fakeStorage(), configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: fakeStorage(), configurable: true });
    paginacao.totalPages = 10;
  });
  afterAll(() => {
    Object.defineProperty(window, 'localStorage', { value: originalLocal, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: originalSession, configurable: true });
  });

  it('reload/link com escopo já salvo mantém ?page=7', () => {
    sessionStorage.setItem('pf:current-empresa-id', 'e1');
    sessionStorage.setItem(
      'pf:empresa-scope-v1',
      JSON.stringify({ mode: 'consolidated', selectedIds: ['e1', 'e2'], focusedId: 'e1' })
    );
    montar(Probe, [`${rota}?page=7`]);
    expect(url()).toBe(`${rota}?page=7`);
  });

  it('navegador novo (sem escopo salvo) também mantém ?page=7', () => {
    montar(Probe, [`${rota}?page=7`]);
    expect(sessionStorage.getItem('pf:current-empresa-id')).toBe('e1');
    expect(url()).toBe(`${rota}?page=7`);
  });

  it('troca real de empresa volta à página 1', () => {
    sessionStorage.setItem('pf:current-empresa-id', 'e1');
    montar(Probe, [`${rota}?page=7`]);
    act(() => {
      window.dispatchEvent(
        new CustomEvent('sync-financial-filters', { detail: { empresaId: 'e2' } })
      );
    });
    expect(url()).toBe(rota);
  });

  it('página além do total vai para a última, sem nova entrada no histórico', () => {
    paginacao.totalPages = 2;
    montar(Probe, ['/inicio', `${rota}?page=99`]);
    expect(url()).toBe(`${rota}?page=2`);
    act(() => nav(-1));
    expect(url()).toBe('/inicio');
  });
});
