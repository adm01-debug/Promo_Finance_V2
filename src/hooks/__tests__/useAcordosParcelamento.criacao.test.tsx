/**
 * Testes — criação do acordo de parcelamento (E-017, E-018 e ACH-HK-01).
 *
 *  - E-017: `new Date('yyyy-MM-dd')` é meia-noite UTC; em BRT o vencimento e
 *    todas as parcelas eram gravados um dia antes ('2026-12-10' → '2026-12-09').
 *  - E-018: divisão em float dava 33,34/33,34/33,32… e sobra na última parcela;
 *    agora é centavo inteiro com a sobra distribuída nas primeiras parcelas.
 *  - ACH-HK-01: acordo + parcelas + saída das contas da régua vão numa chamada
 *    só (RPC criar_acordo_parcelamento). O cliente não faz mais três escritas
 *    soltas: se o banco recusar, nada fica pela metade.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { toast } from 'sonner';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';

const { mockFrom, mockRpc } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useAcordosParcelamento } from '../useAcordosParcelamento';
import { criarQueryClient, criarWrapper, montaClienteCom } from './useAcordosParcelamento.harness';
import type { CreateAcordoData } from '../useAcordosParcelamento.types';

let queryClient: QueryClient;
const wrapper = criarWrapper(() => queryClient);

const ACORDO_BASE: CreateAcordoData = {
  cliente_nome: 'Cliente Teste',
  valor_original: 100,
  numero_parcelas: 3,
  data_primeiro_vencimento: '2026-12-10',
  dia_vencimento: 10,
  contas_receber_ids: [],
  empresa_id: 'emp-1',
};

interface ParcelaPayload {
  numero_parcela: number;
  valor: number;
  data_vencimento: string;
}

beforeEach(() => {
  vi.clearAllMocks();
  montaClienteCom(mockFrom, {});
  mockRpc.mockResolvedValue({
    data: { acordo_id: 'ac-1', numero_acordo: 'AC-2026-001', parcelas: 3, contas_em_acordo: 0 },
    error: null,
  });
  queryClient = criarQueryClient();
});

async function criaAcordo(data: CreateAcordoData) {
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    await new Promise<void>((ok) => {
      result.current.criarAcordo(data, { onSettled: () => ok() });
    });
  });

  expect(mockRpc).toHaveBeenCalledTimes(1);
  const [nome, args] = mockRpc.mock.calls[0] as [string, { p_payload: Record<string, unknown> }];
  expect(nome).toBe('criar_acordo_parcelamento');
  return args.p_payload as { parcelas: ParcelaPayload[] } & Record<string, unknown>;
}

describe('criarAcordo — vencimentos e centavos', () => {
  it('grava a primeira parcela no dia informado, não no dia anterior', async () => {
    const payload = await criaAcordo(ACORDO_BASE);
    expect(payload.parcelas.map((p) => p.data_vencimento)).toEqual([
      '2026-12-10',
      '2027-01-10',
      '2027-02-10',
    ]);
  });

  it('divide 100,00 em 3 parcelas inteiras com a sobra nas primeiras', async () => {
    const { parcelas } = await criaAcordo(ACORDO_BASE);
    expect(parcelas.map((p) => p.valor)).toEqual([33.34, 33.33, 33.33]);
    const soma = parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(10000);
  });

  it('aplica desconto e juros em centavos e fecha o total exato', async () => {
    const payload = await criaAcordo({
      ...ACORDO_BASE,
      valor_original: 1000,
      desconto_percentual: 10,
      juros_percentual: 5,
      numero_parcelas: 7,
    });
    const soma = payload.parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(94500);
  });
});

describe('criarAcordo — transação única com as contas da régua (ACH-HK-01)', () => {
  const COM_CONTAS: CreateAcordoData = {
    ...ACORDO_BASE,
    contas_receber_ids: ['cr-1', 'cr-2'],
  };

  it('manda empresa, contas e parcelas no payload da RPC, sem escritas soltas', async () => {
    const escritas = montaClienteCom(mockFrom, {});
    const payload = await criaAcordo(COM_CONTAS);
    expect(payload).toMatchObject({
      empresa_id: 'emp-1',
      contas_receber_ids: ['cr-1', 'cr-2'],
      numero_parcelas: 3,
    });
    // `from` só é chamado pelos SELECTs do próprio hook; nenhuma escrita solta.
    expect(escritas).toHaveLength(0);
  });

  it('falha da RPC não anuncia sucesso e mostra a mensagem de erro', async () => {
    montaClienteCom(mockFrom, {});
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'conta_receber_fora_da_empresa_do_acordo' },
    });
    const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await new Promise<void>((ok) => {
        result.current.criarAcordo(COM_CONTAS, { onSettled: () => ok() });
      });
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('resposta sem acordo_id é tratada como falha', async () => {
    montaClienteCom(mockFrom, {});
    mockRpc.mockResolvedValueOnce({ data: {}, error: null });
    const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await new Promise<void>((ok) => {
        result.current.criarAcordo(COM_CONTAS, { onSettled: () => ok() });
      });
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('no sucesso invalida acordos e contas a receber', async () => {
    montaClienteCom(mockFrom, {});
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await criaAcordo(COM_CONTAS);
    const chaves = invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey));
    expect(chaves).toContain(JSON.stringify(['acordos-parcelamento']));
    expect(chaves).toContain(JSON.stringify(['contas-receber']));
    expect(toast.success).toHaveBeenCalled();
  });
});
