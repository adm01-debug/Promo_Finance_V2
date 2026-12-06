/**
 * Testes — criação do acordo de parcelamento (E-017, E-018 e atomicidade).
 *
 *  - E-017: `new Date('yyyy-MM-dd')` é meia-noite UTC; em BRT o vencimento e
 *    todas as parcelas eram gravados um dia antes ('2026-12-10' → '2026-12-09').
 *  - E-018: divisão em float dava 33,34/33,34/33,32… e sobra na última parcela;
 *    agora é centavo inteiro com a sobra distribuída nas primeiras parcelas.
 *  - Atomicidade: a criação passou a ser uma única chamada à RPC transacional
 *    `public.criar_acordo_parcelamento`. Antes eram 4 escritas soltas — falha no
 *    meio deixava acordo sem parcelas, e o erro ao marcar as contas de origem
 *    como 'em_acordo' era só logado, então a régua seguia cobrando o cliente.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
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

import { toast } from 'sonner';
import { useAcordosParcelamento } from '../useAcordosParcelamento';
import {
  criarQueryClient,
  criarWrapper,
  montaClienteCom,
  type Escrita,
} from './useAcordosParcelamento.harness';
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

type ParcelaEnviada = { numero_parcela: number; valor: number; data_vencimento: string };
type ArgsRpc = {
  p_empresa_id: string;
  p_acordo: Record<string, unknown>;
  p_parcelas: ParcelaEnviada[];
  p_contas_receber_ids: string[];
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = criarQueryClient();
  mockRpc.mockResolvedValue({
    data: { id: 'ac-1', numero_acordo: 'AC-2026-001' },
    error: null,
  });
});

/** Dispara a criação e devolve o que foi enviado à RPC + as escritas diretas. */
async function criaAcordo(data: CreateAcordoData) {
  const escritas = montaClienteCom(mockFrom, {
    acordos_parcelamento: [{ data: [], error: null }],
  });
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    result.current.criarAcordo(data);
  });

  await waitFor(() =>
    expect(mockRpc.mock.calls.some(([fn]) => fn === 'criar_acordo_parcelamento')).toBe(true)
  );

  const chamada = mockRpc.mock.calls.find(([fn]) => fn === 'criar_acordo_parcelamento');
  if (!chamada) throw new Error('criar_acordo_parcelamento não foi chamada');
  return { args: chamada[1] as ArgsRpc, escritas };
}

describe('criarAcordo — vencimentos e centavos', () => {
  it('grava a primeira parcela no dia informado, não no dia anterior', async () => {
    const { args } = await criaAcordo(ACORDO_BASE);
    expect(args.p_parcelas.map((p) => p.data_vencimento)).toEqual([
      '2026-12-10',
      '2027-01-10',
      '2027-02-10',
    ]);
  });

  it('divide 100,00 em 3 parcelas inteiras com a sobra nas primeiras', async () => {
    const { args } = await criaAcordo(ACORDO_BASE);
    expect(args.p_parcelas.map((p) => p.valor)).toEqual([33.34, 33.33, 33.33]);
    const soma = args.p_parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(10000);
  });

  it('aplica desconto e juros em centavos e fecha o total exato', async () => {
    const { args } = await criaAcordo({
      ...ACORDO_BASE,
      valor_original: 1000,
      desconto_percentual: 10,
      juros_percentual: 5,
      numero_parcelas: 7,
    });
    const soma = args.p_parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(94500);
  });
});

describe('criarAcordo — escrita transacional', () => {
  it('cria tudo numa só chamada à RPC, sem insert/update diretos', async () => {
    const { args, escritas } = await criaAcordo({
      ...ACORDO_BASE,
      contas_receber_ids: ['cr-1', 'cr-2'],
    });

    expect(args.p_empresa_id).toBe('emp-1');
    expect(args.p_contas_receber_ids).toEqual(['cr-1', 'cr-2']);
    expect(args.p_acordo.numero_parcelas).toBe(3);
    // Numeração é responsabilidade da RPC: o front não chama mais gerar_numero_acordo.
    expect(mockRpc.mock.calls.map(([fn]) => fn)).not.toContain('gerar_numero_acordo');
    // Nenhuma escrita fora da transação (era aqui que o acordo ficava pela metade).
    expect(
      escritas.filter((e: Escrita) => ['insert', 'update', 'delete'].includes(e.metodo))
    ).toEqual([]);
  });

  it('mostra o motivo real quando a RPC recusa, em vez de erro genérico', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'contas_nao_marcadas: 1 de 2' } });
    montaClienteCom(mockFrom, { acordos_parcelamento: [{ data: [], error: null }] });

    const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.criarAcordo(ACORDO_BASE);
    });

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls[0][0]).toContain('mudou durante a operação');
  });
});
