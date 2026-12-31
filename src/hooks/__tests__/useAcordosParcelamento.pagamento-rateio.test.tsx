/**
 * Testes — pagamento de parcela de acordo entra no caixa (E128 / CP-03).
 *
 * O valor recebido de um título vem só do que entrou no caixa: cada parcela paga
 * gera movimentação pela RPC registrar_recebimento_titulo, rateada entre as contas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';

const { mockFrom, mockRpc, toastErro, toastSucesso } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  toastErro: vi.fn(),
  toastSucesso: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));
vi.mock('sonner', () => ({ toast: { success: toastSucesso, error: toastErro } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useAcordosParcelamento } from '../useAcordosParcelamento';
import { ratearPeloSaldo } from '../useAcordosParcelamento.caixa';
import {
  criarQueryClient,
  criarWrapper,
  filaParcelas,
  montaClienteCom,
  type Resultado,
} from './useAcordosParcelamento.harness';

let queryClient: QueryClient;
const wrapper = criarWrapper(() => queryClient);

beforeEach(() => {
  vi.clearAllMocks();
  mockRpc.mockResolvedValue({ data: true, error: null });
  queryClient = criarQueryClient();
});

interface Cenario {
  contas: Array<{ id: string; valor: number; valor_recebido?: number; status?: string }>;
  /** Contas gravadas no acordo; padrão: as mesmas de `contas`. */
  contratadas?: string[];
  valorPago: number;
  jaLancadas?: Array<{ conta_receber_id: string; valor: number }>;
  restantes?: string[];
}

async function pagarParcela({ contas, contratadas, valorPago, jaLancadas, restantes }: Cenario) {
  const respostas: Record<string, Resultado[]> = {
    acordos_parcelamento: [
      { data: [], error: null },
      {
        data: [
          {
            id: 'ac-1',
            numero_acordo: 'A-7',
            contas_receber_ids: contratadas ?? contas.map((c) => c.id),
          },
        ],
        error: null,
      },
    ],
    parcelas_acordo: filaParcelas({
      data: (restantes ?? ['pago', 'pendente']).map((status) => ({ status })),
      error: null,
    }),
    movimentacoes: [{ data: jaLancadas ?? [], error: null }],
    contas_receber: [
      { data: contas.map((c) => ({ valor_recebido: 0, status: 'em_acordo', ...c })), error: null },
      { data: [], error: null },
    ],
  };
  const escritas = montaClienteCom(mockFrom, respostas);
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  act(() =>
    result.current.registrarPagamento({ parcelaId: 'p-1', valorPago, dataPagamento: '2026-04-10' })
  );
  await waitFor(() =>
    expect(toastSucesso.mock.calls.length + toastErro.mock.calls.length).toBeGreaterThan(0)
  );
  return escritas;
}

const lancado = () =>
  mockRpc.mock.calls.map(([, p]) => [
    (p as Record<string, unknown>).p_conta_receber_id,
    (p as Record<string, unknown>).p_valor,
  ]);

describe('registrarPagamento — a parcela entra no caixa', () => {
  it('lança a parcela na hora, mesmo com outras pendentes, pela rotina de recebimento', async () => {
    // Regressão: a parcela era só marcada como paga; o dinheiro não entrava no
    // caixa nem no título até a última, e nem nela gerava movimentação.
    const escritas = await pagarParcela({ contas: [{ id: 'cr-1', valor: 1000 }], valorPago: 250 });

    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('registrar_recebimento_titulo', {
      p_conta_receber_id: 'cr-1',
      p_valor: 250,
      p_data: '2026-04-10',
      p_observacoes: 'Parcela 1 do acordo A-7',
      p_ref_origem: 'acordo:parcela:p-1',
    });
    expect(escritas.map((e) => e.tabela)).toEqual(['parcelas_acordo']);
    expect(toastSucesso).toHaveBeenCalled();
  });

  it('rateia pelo saldo devedor de cada conta', async () => {
    // cr-1 já recebeu 200: saldos iguais (300 e 300) levam cotas iguais.
    await pagarParcela({
      contas: [
        { id: 'cr-1', valor: 500, valor_recebido: 200 },
        { id: 'cr-2', valor: 300 },
      ],
      valorPago: 100,
    });
    expect(lancado()).toEqual([
      ['cr-1', 50],
      ['cr-2', 50],
    ]);
  });

  it('conta que saiu do acordo não recebe; o valor todo vai para as que ficaram', async () => {
    await pagarParcela({
      contas: [
        { id: 'c1', valor: 100 },
        { id: 'c2', valor: 100, valor_recebido: 100, status: 'pago' },
      ],
      valorPago: 50,
    });
    expect(lancado()).toEqual([['c1', 50]]);
  });

  it('repetir depois de falha no meio lança só o que faltou', async () => {
    await pagarParcela({
      contas: [
        { id: 'cr-1', valor: 500, valor_recebido: 400 },
        { id: 'cr-2', valor: 300 },
      ],
      valorPago: 640,
      jaLancadas: [{ conta_receber_id: 'cr-1', valor: 400 }],
    });
    expect(lancado()).toEqual([['cr-2', 240]]);
  });

  it('repetir com tudo já lançado só dá baixa na parcela', async () => {
    const escritas = await pagarParcela({
      contas: [{ id: 'cr-1', valor: 500, valor_recebido: 500 }],
      valorPago: 500,
      jaLancadas: [{ conta_receber_id: 'cr-1', valor: 500 }],
    });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(escritas.map((e) => e.tabela)).toEqual(['parcelas_acordo']);
  });

  it('caixa recusado: a parcela continua pendente e o motivo aparece', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'forbidden_empresa_access' } });
    const escritas = await pagarParcela({ contas: [{ id: 'cr-1', valor: 500 }], valorPago: 500 });

    expect(escritas).toEqual([]);
    expect(toastSucesso).not.toHaveBeenCalled();
    expect(toastErro).toHaveBeenCalledWith('Erro ao registrar pagamento', {
      description: 'forbidden_empresa_access',
    });
  });

  it('aborta quando uma conta contratada não volta do select', async () => {
    const escritas = await pagarParcela({
      contas: [{ id: 'cr-1', valor: 500 }],
      contratadas: ['cr-1', 'cr-2'],
      valorPago: 100,
    });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(escritas).toEqual([]);
    expect(toastErro).toHaveBeenCalled();
  });
});

describe('ratearPeloSaldo', () => {
  it.each([
    ['desconto: cota proporcional', [50000, 30000], 64000, [40000, 24000]],
    ['centavos: nunca passa do total pago', [1, 1, 1, 1], 2, [1, 1, 0, 0]],
    ['juros acima do principal ficam na última conta', [10000, 10000], 22000, [10000, 12000]],
    ['sem saldo restante: tudo é juro', [0, 0], 500, [0, 500]],
  ])('%s', (_nome, saldos, total, esperado) => {
    expect(ratearPeloSaldo(saldos, total)).toEqual(esperado);
  });
});
