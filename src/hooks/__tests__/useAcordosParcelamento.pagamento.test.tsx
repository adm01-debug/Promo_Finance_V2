/**
 * Testes — useAcordosParcelamento (Etapa 20)
 *
 * Dois defeitos, ambos com toast de sucesso por cima:
 *
 *  - `registrarPagamento` decidia a quitação com
 *    `parcelas?.every((p) => p.status === 'pago')`. Errava nos dois sentidos:
 *    select falhando ⇒ `undefined` ⇒ acordo nunca quitado; select devolvendo
 *    `[]` (o que a RLS produz) ⇒ `[].every()` é `true` ⇒ acordo quitado sem
 *    nenhuma parcela paga. E o update de quitação era descartado.
 *  - `cancelarAcordo` descartava o cancelamento das parcelas e não verificava
 *    se o acordo existia.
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
import {
  PAGAMENTO,
  criarQueryClient,
  criarWrapper,
  filaParcelas,
  montaClienteCom,
  criarChain,
  type Escrita,
  type Resultado,
} from './useAcordosParcelamento.harness';

let queryClient: QueryClient;
const wrapper = criarWrapper(() => queryClient);

beforeEach(() => {
  vi.clearAllMocks();
  mockRpc.mockResolvedValue({ data: true, error: null });
  queryClient = criarQueryClient();
});

async function montaHook(respostas: Record<string, Resultado[]>) {
  const escritas = montaClienteCom(mockFrom, respostas);
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return { result, escritas };
}

describe('registrarPagamento', () => {
  it('grava data_pagamento e valor_pago na parcela', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: [] }], error: null },
      ],
      parcelas_acordo: filaParcelas({ data: [{ status: 'pendente' }], error: null }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() =>
      expect(escritas.some((e) => e.tabela === 'parcelas_acordo' && e.metodo === 'update')).toBe(
        true
      )
    );
    expect(
      escritas.find((e) => e.tabela === 'parcelas_acordo' && e.metodo === 'update')?.payload
    ).toEqual({ status: 'pago', data_pagamento: '2026-04-10', valor_pago: 500 });
  });

  it('quita o acordo quando todas as parcelas estão pagas', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1' }], error: null },
      ],
      parcelas_acordo: filaParcelas({
        data: [{ status: 'pago' }, { status: 'pago' }],
        error: null,
      }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() =>
      expect(
        escritas.some((e) => e.tabela === 'acordos_parcelamento' && e.metodo === 'update')
      ).toBe(true)
    );
  });

  it('quitar encerra as contas do acordo sem gravar valor recebido à mão', async () => {
    // Regressão: a quitação gravava valor_recebido direto no título, sem
    // movimentação de caixa (CP-03 / E128).
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', numero_acordo: 'A-1', contas_receber_ids: ['cr-1'] }], error: null },
      ],
      parcelas_acordo: filaParcelas({ data: [{ status: 'pago' }], error: null }),
      contas_receber: [
        {
          data: [{ id: 'cr-1', valor: 800, valor_recebido: 0, status: 'em_acordo' }],
          error: null,
        },
        { data: [{ id: 'cr-1' }], error: null },
      ],
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() => expect(toastSucesso).toHaveBeenCalled());
    expect(escritas.filter((e) => e.tabela === 'contas_receber').map((e) => e.payload)).toEqual([
      { status: 'pago', data_recebimento: '2026-04-10' },
    ]);
  });

  it('quita o acordo sem quebrar quando contas_receber_ids vem vazio/nulo', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: null }], error: null },
      ],
      parcelas_acordo: filaParcelas({
        data: [{ status: 'pago' }],
        error: null,
      }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() =>
      expect(
        escritas.some((e) => e.tabela === 'acordos_parcelamento' && e.metodo === 'update')
      ).toBe(true)
    );
    expect(escritas.some((e) => e.tabela === 'contas_receber')).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('não quita quando ainda há parcela pendente', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: [] }], error: null },
      ],
      parcelas_acordo: filaParcelas({
        data: [{ status: 'pago' }, { status: 'pendente' }],
        error: null,
      }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() => expect(toastSucesso).toHaveBeenCalled());
    expect(escritas.some((e) => e.tabela === 'acordos_parcelamento')).toBe(false);
  });

  it('não quita acordo cujas parcelas voltaram vazias — [].every() é true', async () => {
    // A RLS devolvendo zero linhas fazia o acordo ser quitado sem nenhuma
    // parcela paga, e o toast confirmava.
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: [] }], error: null },
      ],
      parcelas_acordo: filaParcelas({ data: [], error: null }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() => expect(toastSucesso).toHaveBeenCalled());
    expect(escritas.some((e) => e.tabela === 'acordos_parcelamento')).toBe(false);
  });

  it('falha quando a conferência das parcelas dá erro', async () => {
    const { result } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: [] }], error: null },
      ],
      parcelas_acordo: filaParcelas({
        data: null,
        error: { code: '42501', message: 'sem permissão' },
      }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() => expect(toastErro).toHaveBeenCalled());
    expect(toastSucesso).not.toHaveBeenCalled();
  });

  it('falha quando a quitação não atinge linha alguma', async () => {
    const { result } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1', contas_receber_ids: [] }], error: null },
        { data: [], error: null },
      ],
      parcelas_acordo: filaParcelas({ data: [{ status: 'pago' }], error: null }),
    });

    act(() => result.current.registrarPagamento(PAGAMENTO));

    await waitFor(() => expect(toastErro).toHaveBeenCalled());
    expect(toastSucesso).not.toHaveBeenCalled();
  });
});

describe('cancelarAcordo', () => {
  it('expõe isRegistrandoPagamento e isCancelando enquanto as mutations correm (etapa 148)', async () => {
    const liberar: (() => void)[] = [];
    const escritas: Escrita[] = [];
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela !== 'parcelas_acordo') {
        return criarChain({ data: [{ id: 'ac-1' }], error: null }, escritas, tabela);
      }
      const chain: Record<string, unknown> = {};
      for (const metodo of ['select', 'update', 'eq', 'in', 'order', 'single']) {
        chain[metodo] = vi.fn(() => chain);
      }
      // Trava a resolução da promise para observar o isPending ligado.
      chain.then = (resolver: (v: Resultado) => unknown) =>
        new Promise<void>((pronto) => liberar.push(pronto)).then(() =>
          resolver({ data: [{ status: 'pendente' }], error: null })
        );
      return chain;
    });

    const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isRegistrandoPagamento).toBe(false);
    expect(result.current.isCancelando).toBe(false);

    act(() => result.current.registrarPagamento(PAGAMENTO));
    await waitFor(() => expect(result.current.isRegistrandoPagamento).toBe(true));
    await act(async () => {
      while (liberar.length) liberar.shift()!();
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.isRegistrandoPagamento).toBe(false));

    act(() => result.current.cancelarAcordo('ac-1'));
    await waitFor(() => expect(result.current.isCancelando).toBe(true));
    await act(async () => {
      while (liberar.length) liberar.shift()!();
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.isCancelando).toBe(false));
  });

  it('cancela parcelas pendentes e o acordo', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1' }], error: null },
      ],
      parcelas_acordo: [{ data: [], error: null }],
    });

    act(() => result.current.cancelarAcordo('ac-1'));

    await waitFor(() => expect(toastSucesso).toHaveBeenCalledWith('Acordo cancelado'));
    expect(escritas.map((e) => `${e.tabela}.${e.metodo}`)).toEqual([
      'parcelas_acordo.update',
      'acordos_parcelamento.update',
    ]);
  });

  it('acordo sem parcelas pendentes não é tratado como falha', async () => {
    // Zero linhas aqui é o resultado correto: todas as parcelas já estavam
    // pagas. Exigir linha alguma seria transformar um caso válido em erro.
    const { result } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [{ id: 'ac-1' }], error: null },
      ],
      parcelas_acordo: [{ data: [], error: null, count: 0 }],
    });

    act(() => result.current.cancelarAcordo('ac-1'));

    await waitFor(() => expect(toastSucesso).toHaveBeenCalledWith('Acordo cancelado'));
  });

  it('falha quando o cancelamento das parcelas é recusado', async () => {
    const { result, escritas } = await montaHook({
      acordos_parcelamento: [{ data: [], error: null }],
      parcelas_acordo: [{ data: null, error: { code: '42501', message: 'sem permissão' } }],
    });

    act(() => result.current.cancelarAcordo('ac-1'));

    await waitFor(() => expect(toastErro).toHaveBeenCalledWith('Erro ao cancelar acordo'));
    expect(escritas.some((e) => e.tabela === 'acordos_parcelamento')).toBe(false);
  });

  it('falha quando o acordo não existe', async () => {
    const { result } = await montaHook({
      acordos_parcelamento: [
        { data: [], error: null },
        { data: [], error: null },
      ],
      parcelas_acordo: [{ data: [], error: null }],
    });

    act(() => result.current.cancelarAcordo('ac-inexistente'));

    await waitFor(() => expect(toastErro).toHaveBeenCalledWith('Erro ao cancelar acordo'));
    expect(toastSucesso).not.toHaveBeenCalled();
  });
});
