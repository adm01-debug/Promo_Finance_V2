/**
 * Testes — criação do acordo de parcelamento (E-017 e E-018 do plano de front).
 *
 * A criação passou a ser UMA chamada a `criar_acordo_parcelamento` (transação
 * no Postgres). Antes eram três escritas soltas daqui — acordo, parcelas e
 * `contas_receber.status='em_acordo'` — e a última só era logada em caso de
 * erro: falha no meio deixava acordo sem parcela, ou conta negociada que a
 * régua de cobrança continuava cobrando. As asserções de centavo e vencimento
 * seguem valendo; só mudaram de `insert` para o payload `p_parcelas` da RPC.
 *
 *  - E-017: `new Date('yyyy-MM-dd')` é meia-noite UTC; em BRT o vencimento e
 *    todas as parcelas eram gravados um dia antes ('2026-12-10' → '2026-12-09').
 *  - E-018: divisão em float dava 33,34/33,34/33,32… e sobra na última parcela;
 *    agora é centavo inteiro com a sobra distribuída nas primeiras parcelas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';

const { mockFrom, mockRpc } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(() =>
    Promise.resolve({ data: { id: 'ac-1', numero_acordo: 'AC-2026-001' }, error: null })
  ),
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
import { useAcordosParcelamento, mensagemDeErroAcordo } from '../useAcordosParcelamento';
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

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = criarQueryClient();
});

type ArgsRpc = {
  p_empresa_id: string;
  p_acordo: Record<string, unknown>;
  p_parcelas: Array<{ valor: number; data_vencimento: string; numero_parcela: number }>;
  p_contas_receber_ids: string[];
};

async function criarAcordoRpc(data: CreateAcordoData) {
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
  return { args: chamada[1] as unknown as ArgsRpc, escritas };
}

async function criaAcordo(data: CreateAcordoData) {
  const { args } = await criarAcordoRpc(data);
  return args.p_parcelas;
}

describe('criarAcordo — vencimentos e centavos', () => {
  it('grava a primeira parcela no dia informado, não no dia anterior', async () => {
    const parcelas = await criaAcordo(ACORDO_BASE);
    expect(parcelas.map((p) => p.data_vencimento)).toEqual([
      '2026-12-10',
      '2027-01-10',
      '2027-02-10',
    ]);
  });

  it('divide 100,00 em 3 parcelas inteiras com a sobra nas primeiras', async () => {
    const parcelas = await criaAcordo(ACORDO_BASE);
    expect(parcelas.map((p) => p.valor)).toEqual([33.34, 33.33, 33.33]);
    const soma = parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(10000);
  });

  it('aplica desconto e juros em centavos e fecha o total exato', async () => {
    const parcelas = await criaAcordo({
      ...ACORDO_BASE,
      valor_original: 1000,
      desconto_percentual: 10,
      juros_percentual: 5,
      numero_parcelas: 7,
    });
    const soma = parcelas.reduce((acc, p) => acc + Math.round(p.valor * 100), 0);
    expect(soma).toBe(94500);
  });
});

describe('criarAcordo — atomicidade', () => {
  it('grava acordo, parcelas e contas em uma única transação, sem escrita solta', async () => {
    const { args, escritas } = await criarAcordoRpc({
      ...ACORDO_BASE,
      contas_receber_ids: ['cr-1', 'cr-2'],
    });

    expect(args.p_empresa_id).toBe('emp-1');
    expect(args.p_contas_receber_ids).toEqual(['cr-1', 'cr-2']);
    expect(args.p_parcelas).toHaveLength(3);
    // Numeração e autoria saem da função: não podem vir do front.
    expect(args.p_acordo).not.toHaveProperty('numero_acordo');
    expect(args.p_acordo).not.toHaveProperty('created_by');

    const escritasDiretas = escritas.filter((e) =>
      ['acordos_parcelamento', 'parcelas_acordo', 'contas_receber'].includes(e.tabela)
    );
    expect(escritasDiretas).toEqual([]);
    expect(mockRpc.mock.calls.some(([fn]) => fn === 'gerar_numero_acordo')).toBe(false);
  });

  it('erro nomeado pela função chega ao usuário em vez de texto genérico', async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'contas_nao_marcadas: 1 de 2 linhas' },
    } as never);

    montaClienteCom(mockFrom, { acordos_parcelamento: [{ data: [], error: null }] });
    const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.criarAcordo({ ...ACORDO_BASE, contas_receber_ids: ['cr-1', 'cr-2'] });
    });

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls[0][0]).toContain('não pôde ser marcada');
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('mensagemDeErroAcordo', () => {
  it('traduz os erros da função e repassa o desconhecido', () => {
    expect(mensagemDeErroAcordo('forbidden_empresa_access')).toBe('Sem acesso a esta empresa.');
    expect(mensagemDeErroAcordo('parcelas_nao_gravadas: 0 de 3 linhas')).toContain(
      'Nada foi gravado'
    );
    expect(mensagemDeErroAcordo('deadlock detected')).toBe('deadlock detected');
  });
});
