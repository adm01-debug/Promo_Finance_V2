/**
 * Regressao (item 18 da auditoria de docs): a DRE tributaria somava aliquotas
 * fixas no codigo (PIS 1,65% + COFINS 7,6% + ICMS 4% + ISS 2,5% + "CBS 12%" +
 * IBS 1,7% + IS 0,4%), inventava custos (55% da receita liquida), lucro, IRPJ,
 * CSLL e um "comparativo de regime otimo" com economia garantida.
 *
 * Agora a DRE usa o tributo apurado em `faturamento_mensal.valor_impostos` e
 * declara o que nao sabe: especies nao sao rateadas, custos/lucro ficam de fora
 * e o painel explica o motivo em vez de mostrar numero inventado.
 */
import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockInvoke } = vi.hoisted(() => ({ mockInvoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));

import { DRETributariaPanel } from '../DRETributariaPanel';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

const dreBase = {
  periodo: '2026-12',
  receita_bruta: 100000,
  deducoes: {
    cbs: 0,
    ibs: 0,
    imposto_seletivo: 0,
    pis: 0,
    cofins: 0,
    icms: 0,
    iss: 0,
    total: 11200,
  },
  receita_liquida: 88800,
  custos: null,
  lucro_bruto: null,
  irpj: null,
  csll: null,
  lucro_liquido: null,
  carga_tributaria_pct: 11.2,
  comparativo_regime_otimo: null,
};

describe('DRETributariaPanel — sem aliquotas inventadas', () => {
  it('sem rateio por esfera, mostra o total apurado (não sete espécies)', async () => {
    mockInvoke.mockResolvedValue({
      data: { dre: { ...dreBase, decomposicao: 'nao_disponivel' } },
      error: null,
    });
    render(<DRETributariaPanel empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText('(-) Tributos apurados')).toBeTruthy();
    expect(screen.queryByText('(-) CBS')).toBeNull();
    expect(screen.queryByText('(-) PIS')).toBeNull();
  });

  it('com rateio por esfera, mostra federal e municipal', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        dre: {
          ...dreBase,
          decomposicao: 'por_esfera',
          tributos_federal: 9200,
          tributos_municipal: 2000,
        },
      },
      error: null,
    });
    render(<DRETributariaPanel empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText('(-) Tributos federais')).toBeTruthy();
    expect(screen.getByText('(-) Tributos municipais')).toBeTruthy();
    expect(screen.queryByText('(-) Tributos apurados')).toBeNull();
  });

  it('não inventa custos, lucro nem IRPJ/CSLL: explica a ausência', async () => {
    mockInvoke.mockResolvedValue({
      data: { dre: { ...dreBase, decomposicao: 'nao_disponivel' } },
      error: null,
    });
    render(<DRETributariaPanel empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText(/não há despesas lançadas/i)).toBeTruthy();
    expect(screen.queryByText('(=) Lucro Líquido Tributário')).toBeNull();
    expect(screen.queryByText('(-) IRPJ')).toBeNull();
  });

  it('falha na consulta de faturamento aparece como erro, não como "sem dados"', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('falha de leitura') });
    render(<DRETributariaPanel empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText(/Não foi possível carregar a DRE tributária/i)).toBeTruthy();
    expect(screen.queryByText('Sem dados para o período.')).toBeNull();
  });
});
