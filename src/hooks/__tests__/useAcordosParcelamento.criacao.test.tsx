/**
 * Testes — criação do acordo de parcelamento (E-017 e E-018 do plano de front).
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
  mockRpc: vi.fn(() => Promise.resolve({ data: 'AC-2026-001', error: null })),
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

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = criarQueryClient();
});

async function criaAcordo(data: CreateAcordoData) {
  const escritas = montaClienteCom(mockFrom, {
    acordos_parcelamento: [
      { data: [], error: null },
      { data: { id: 'ac-1' }, error: null },
      { data: [], error: null },
      { data: [], error: null },
    ],
  });
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => {
    result.current.criarAcordo(data);
  });

  await waitFor(() =>
    expect(
      escritas.some((e: Escrita) => e.tabela === 'parcelas_acordo' && e.metodo === 'insert')
    ).toBe(true)
  );

  const insercao = escritas.find(
    (e: Escrita) => e.tabela === 'parcelas_acordo' && e.metodo === 'insert'
  );
  if (!insercao) throw new Error('parcelas_acordo não recebeu insert');
  return insercao.payload as Array<{ valor: number; data_vencimento: string }>;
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
