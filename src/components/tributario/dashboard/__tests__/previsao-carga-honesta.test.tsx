/**
 * Regressao (item 20 da auditoria de docs): o widget "Previsão Tributária IA"
 * mostrava numeros que a edge inventava — base fixa de R$ 28.500, sazonalidade
 * `Math.sin`, tendencia de +1,2%/mes, split CBS/IBS/IS 36/51/resto, confianca
 * 70-2,5*i e "economia potencial" como percentual arbitrario da base.
 *
 * Agora a edge usa apenas o historico real (carga efetiva sobre a receita media)
 * e devolve `previsao_base: []` quando nao da para apurar a carga. Estes testes
 * travam os dois contratos: vazio nao vira grafico com numero, e impacto nao
 * apurado aparece como "A apurar" em vez de virar dinheiro.
 */
import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockInvoke } = vi.hoisted(() => ({ mockInvoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...p }: Record<string, unknown> & { children?: ReactNode }) => (
      <div {...p}>{children}</div>
    ),
  },
}));

import { PrevisaoTributariaIA } from '../PrevisaoTributariaIA';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

const baseResponse = {
  empresa_id: 'e1',
  gerado_em: '2026-12-12T00:00:00.000Z',
  historico_meses: 0,
  previsao_base: [],
  cenario_conservador_total: 0,
  cenario_agressivo_total: 0,
  acoes_recomendadas: [],
  resumo_executivo: 'Sem previsao: nenhuma competencia encontrada em faturamento_mensal.',
  origem: 'sem_historico',
  carga_efetiva_pct: null,
  base_mensal: 0,
  dispersao_mensal: 0,
};

describe('PrevisaoTributariaIA — sem numeros inventados', () => {
  it('não anuncia IA no título (a projeção é determinística)', async () => {
    mockInvoke.mockResolvedValue({ data: baseResponse, error: null });
    render(<PrevisaoTributariaIA empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText('Previsão de carga tributária')).toBeTruthy();
    expect(screen.queryByText(/Previsão Tributária IA/)).toBeNull();
  });

  it('sem histórico, mostra a nota de vazio e esconde cenários', async () => {
    mockInvoke.mockResolvedValue({ data: baseResponse, error: null });
    render(<PrevisaoTributariaIA empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText(/Sem base para projetar/)).toBeTruthy();
    expect(screen.queryByText('Conservador')).toBeNull();
    expect(screen.queryByText('Agressivo')).toBeNull();
  });

  it('impacto não apurado aparece como "A apurar", não como valor', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        ...baseResponse,
        historico_meses: 3,
        origem: 'dados_reais',
        carga_efetiva_pct: 12,
        base_mensal: 12000,
        previsao_base: [
          {
            mes_offset: 1,
            total_tributos: 12000,
            cbs: 0,
            ibs: 0,
            imposto_seletivo: 0,
            confianca_pct: 0,
          },
        ],
        cenario_conservador_total: 12000,
        cenario_agressivo_total: 12000,
        resumo_executivo: 'Projecao de 1 meses: R$ 12.000/mes.',
        acoes_recomendadas: [
          {
            titulo: 'Revisão de créditos PIS/COFINS sobre insumos',
            descricao: 'Apurar créditos não-cumulativos.',
            impacto_estimado_brl: 0,
            prioridade: 'alta',
          },
        ],
      },
      error: null,
    });
    render(<PrevisaoTributariaIA empresaId="e1" />, { wrapper: wrapper() });
    expect(await screen.findByText('A apurar')).toBeTruthy();
    expect(screen.queryByText(/Sem base para projetar/)).toBeNull();
  });
});
