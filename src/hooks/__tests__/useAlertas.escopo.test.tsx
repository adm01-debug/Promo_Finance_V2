/**
 * E-003 — alertas isolados por empresa: lista, contagem, "marcar todos" e insert.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getUser: vi.fn(),
  empresaId: { atual: 'empresa-a' as string | null },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from, auth: { getUser: mocks.getUser } },
}));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: mocks.empresaId.atual }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  LIMITE_ALERTAS_HEADER,
  useAlertas,
  useAlertasNaoLidos,
  useMarcarTodosAlertasComoLidos,
  useCriarAlerta,
} from '../useAlertas';

type Resultado = { data: unknown; error: unknown; count?: number | null };
type Chamada = { metodo: string; args: unknown[] };

function criarChain(resultado: Resultado, chamadas: Chamada[]) {
  const chain: Record<string, unknown> = {};
  for (const metodo of ['select', 'insert', 'update', 'eq', 'order', 'limit', 'single']) {
    chain[metodo] = vi.fn((...args: unknown[]) => {
      chamadas.push({ metodo, args });
      return chain;
    });
  }
  chain.then = (r: (v: Resultado) => unknown) => Promise.resolve(resultado).then(r);
  return chain;
}

function montaCliente(resultado: Resultado = { data: [], error: null }) {
  const chamadas: Chamada[] = [];
  mocks.from.mockImplementation(() => criarChain(resultado, chamadas));
  return chamadas;
}

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const eqs = (chamadas: Chamada[]) =>
  chamadas.filter((c) => c.metodo === 'eq').map((c) => [c.args[0], c.args[1]]);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.empresaId.atual = 'empresa-a';
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
});

describe('useAlertas (E-003)', () => {
  it('lista só a empresa ativa e limita a 50', async () => {
    const chamadas = montaCliente();
    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(eqs(chamadas)).toContainEqual(['empresa_id', 'empresa-a']);
    expect(chamadas.some((c) => c.metodo === 'limit' && c.args[0] === 50)).toBe(true);
  });

  it('Header pede no máximo 20 alertas (E-045)', async () => {
    const chamadas = montaCliente();
    const { result } = renderHook(() => useAlertas({ limite: LIMITE_ALERTAS_HEADER }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(LIMITE_ALERTAS_HEADER).toBeLessThanOrEqual(20);
    expect(chamadas.filter((c) => c.metodo === 'limit').map((c) => c.args[0])).toEqual([20]);
  });

  it('contador de não lidos é leve: head sem linhas e count estimado (E-045)', async () => {
    const chamadas = montaCliente({ data: null, error: null, count: 2 });
    const { result } = renderHook(() => useAlertasNaoLidos(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const select = chamadas.find((c) => c.metodo === 'select');
    expect(select?.args[1]).toEqual({ count: 'estimated', head: true });
    expect(select?.args[0]).not.toBe('*');
  });

  it('contador de não lidos também recorta por empresa', async () => {
    const chamadas = montaCliente({ data: null, error: null, count: 3 });
    const { result } = renderHook(() => useAlertasNaoLidos(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toBe(3);
    expect(eqs(chamadas)).toContainEqual(['empresa_id', 'empresa-a']);
  });

  it('"marcar todos" não toca nos alertas de outra empresa', async () => {
    const chamadas = montaCliente({ data: null, error: null });
    const { result } = renderHook(() => useMarcarTodosAlertasComoLidos(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(chamadas.find((c) => c.metodo === 'update')?.args[0]).toEqual({ lido: true });
    expect(eqs(chamadas)).toContainEqual(['lido', false]);
    expect(eqs(chamadas)).toContainEqual(['empresa_id', 'empresa-a']);
  });

  it('"marcar todos" falha fechada sem empresa selecionada', async () => {
    mocks.empresaId.atual = null;
    const chamadas = montaCliente();
    const { result } = renderHook(() => useMarcarTodosAlertasComoLidos(), { wrapper });

    await expect(
      act(async () => {
        await result.current.mutateAsync();
      })
    ).rejects.toThrow(/Nenhuma empresa/);
    expect(chamadas.some((c) => c.metodo === 'update')).toBe(false);
  });

  it('alerta novo nasce com a empresa ativa', async () => {
    const chamadas = montaCliente({ data: { id: 'al-1' }, error: null });
    const { result } = renderHook(() => useCriarAlerta(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ tipo: 'expert', titulo: 'T', mensagem: 'M' });
    });

    const insert = chamadas.find((c) => c.metodo === 'insert');
    expect(insert?.args[0]).toMatchObject({ empresa_id: 'empresa-a', user_id: 'user-1' });
  });
});
