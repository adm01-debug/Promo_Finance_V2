/**
 * Baixa em massa lança só o saldo em aberto. Com o valor cheio, um título de
 * 1.000 que já tinha 400 no caixa terminava com 1.400.
 */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saldoEmAberto } from '@/lib/financeiro/saldo-em-aberto';
import { useContasPagarLogic } from '../useContasPagarLogic';
import { useContasReceberLogic } from '../useContasReceberLogic';

const m = vi.hoisted(() => {
  const base = {
    data_vencimento: '2026-12-31',
    updated_at: '2026-12-30T10:00:00Z',
    aprovado_por: null,
    fornecedor_id: null,
    empresa_id: 'e1',
  };
  const linhas = [
    {
      ...base,
      id: 'parcial',
      status: 'parcial',
      valor: 1000,
      valor_pago: 400,
      valor_recebido: 400,
    },
    {
      ...base,
      id: 'aberto',
      status: 'pendente',
      valor: 250.1,
      valor_pago: null,
      valor_recebido: null,
    },
  ];
  return {
    rpc: vi.fn(async (_nome: string, _args: Record<string, unknown>) => ({
      data: true,
      error: null,
    })),
    pagina: { data: { data: linhas, totalCount: 2, totalPages: 1 }, isLoading: false },
    todas: { data: linhas },
    receberTodas: { data: { rows: linhas } },
    vazio: { data: undefined },
    mutation: { mutate: () => {}, mutateAsync: async () => {}, isPending: false },
    config: { data: null, isPending: false, isError: false },
    auth: { user: { id: 'u1' } },
  };
});

vi.mock('@/lib/supabase-dynamic', () => ({ supabaseDyn: { rpc: m.rpc } }));
vi.mock('@/hooks/useFinancialData', () => ({
  useContasPagarPaginated: () => m.pagina,
  useContasReceberPaginated: () => m.pagina,
  useContasPagar: () => m.todas,
  useContasReceber: () => m.receberTodas,
  useCentrosCusto: () => m.vazio,
  useEmpresas: () => m.vazio,
  useContasBancarias: () => m.vazio,
  useDeleteContaPagar: () => m.mutation,
  useUpdateContaPagar: () => m.mutation,
}));
vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacao: () => m.config,
  useCriarSolicitacaoAprovacao: () => m.mutation,
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => m.auth }));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const nome of ['select', 'order', 'eq', 'in', 'delete', 'update']) chain[nome] = () => chain;
  chain.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
  return { supabase: { from: () => chain } };
});

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <MemoryRouter>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MemoryRouter>
  );
}

const lancado = (chave: string) =>
  Object.fromEntries(m.rpc.mock.calls.map(([, args]) => [args[chave], args.p_valor]));

describe('baixa em massa pelo saldo em aberto', () => {
  beforeEach(() => m.rpc.mockClear());

  it('contas a receber', async () => {
    const { result } = renderHook(() => useContasReceberLogic(), { wrapper });
    await act(async () => result.current.selectAll());
    await act(async () => result.current.handleBulkMarkAsReceived());
    expect(lancado('p_conta_receber_id')).toEqual({ parcial: 600, aberto: 250.1 });
  });

  it('contas a pagar', async () => {
    const { result } = renderHook(() => useContasPagarLogic(), { wrapper });
    await act(async () => {});
    await act(async () => result.current.selectAll());
    await act(async () => result.current.handleBulkMarkAsPaid());
    expect(lancado('p_conta_pagar_id')).toEqual({ parcial: 600, aberto: 250.1 });
  });

  it('o saldo sai em centavos exatos e nunca fica negativo', () => {
    expect(saldoEmAberto(100.3, 100.1)).toBe(0.2);
    expect(saldoEmAberto(100, 150)).toBe(0);
    expect(saldoEmAberto(null, null)).toBe(0);
  });
});
