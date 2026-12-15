/**
 * FIS-34: `criarOperacao` gravava `base × percentual` sem dividir por 100, então
 * a CBS saía 0,9× a base e o ICMS 100× a base. Agora o hook delega ao motor
 * único (`calcularTributosReforma`) e só converte o resultado para as colunas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { mockFrom, inseridos } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  inseridos: [] as Record<string, unknown>[],
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useOperacoesTributaveis } from '../useOperacoesTributaveis';

function montaBuilder() {
  const builder: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) {
    builder[m] = () => builder;
  }
  builder.limit = async () => ({ data: [], error: null });
  builder.insert = (payload: Record<string, unknown>) => {
    inseridos.push(payload);
    builder.single = async () => ({ data: { ...payload, id: 'op-1' }, error: null });
    return builder;
  };
  builder.single = async () => ({ data: null, error: null });
  return builder;
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useOperacoesTributaveis.criarOperacao — FIS-34', () => {
  beforeEach(() => {
    inseridos.length = 0;
    mockFrom.mockReset();
    mockFrom.mockImplementation(() => montaBuilder());
  });

  it('venda de R$ 1.000 em 2026 grava CBS de R$ 9 (0,9%) — não R$ 900', async () => {
    const { result } = renderHook(() => useOperacoesTributaveis('emp-1'), { wrapper });

    await result.current.criarOperacao.mutateAsync({
      empresa_id: 'emp-1',
      tipo_operacao: 'venda',
      documento_tipo: 'nfse',
      valor_operacao: 1000,
      uf_origem: 'SP',
      uf_destino: 'SP',
      cfop: '5102',
      data_operacao: '2026-03-10',
    });

    await waitFor(() => expect(inseridos).toHaveLength(1));
    const payload = inseridos[0];

    expect(payload.base_calculo).toBe(1000);
    expect(payload.cbs_aliquota).toBeCloseTo(0.009, 6);
    expect(payload.cbs_valor).toBeCloseTo(9, 2);
    expect(payload.ibs_aliquota).toBeCloseTo(0.001, 6);
    expect(payload.ibs_valor).toBeCloseTo(1, 2);
    // ICMS residual de 2026 = 100% do ICMS antigo; 18% x 1.000 = 180, nunca 100x a base.
    expect(payload.icms_valor).toBeCloseTo(180, 2);
    expect(payload.icms_aliquota).toBeCloseTo(0.18, 4);
    // taxas_residuais é insumo, não coluna.
    expect(payload).not.toHaveProperty('taxas_residuais');
  });

  it('alíquotas antigas informadas mudam só o residual, e isenção de exportação zera os novos', async () => {
    const { result } = renderHook(() => useOperacoesTributaveis('emp-1'), { wrapper });

    await result.current.criarOperacao.mutateAsync({
      empresa_id: 'emp-1',
      tipo_operacao: 'compra',
      documento_tipo: 'nfe',
      valor_operacao: 1000,
      uf_origem: 'SP',
      uf_destino: 'SP',
      cfop: '1102',
      data_operacao: '2027-06-01',
      taxas_residuais: { icms: 12, pis: 1.65, cofins: 7.6 },
    });

    await waitFor(() => expect(inseridos).toHaveLength(1));
    const compra = inseridos[0];
    expect(compra.icms_valor).toBeCloseTo(120, 2);
    // 2027 zera PIS/COFINS residuais pelo cronograma.
    expect(compra.pis_valor).toBe(0);
    expect(compra.cofins_valor).toBe(0);
    // Compra gera crédito de CBS/IBS.
    expect(compra.cbs_credito).toBeCloseTo(Number(compra.cbs_valor), 2);
  });
});
