import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * Regressão E-020: parseDateOnly devolve meia-noite local, mas o "hoje" do
 * EXPERT carregava a hora atual. A conta que vence hoje saía de "Próximos 7
 * dias" e, em analisarFluxo, as que vencem em hoje, hoje+7, hoje+14... não
 * entravam em nenhuma semana — a soma das semanas não batia com o total.
 */

const dados: Record<string, unknown[]> = {};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const alvo: Record<string, unknown> = {};
      const passa = () => alvo;
      Object.assign(alvo, {
        select: passa,
        eq: passa,
        gte: passa,
        lte: passa,
        in: passa,
        order: passa,
        then: (r: (v: unknown) => unknown) => r({ data: dados[tabela] ?? [], error: null }),
      });
      return alvo;
    },
  },
}));

// E-052: o Expert só lê com empresa ativa no escopo.
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'emp-1' }),
}));

const { useExpertContext } = await import('@/hooks/useExpertContext');
const { analisarFluxo } = await import('@/hooks/expert-actions/query-actions');
const { toISOLocal } = await import('@/lib/formatters');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

// 15h locais: qualquer hora depois da meia-noite reproduz o bug.
const AGORA = new Date(2026, 11, 1, 15, 0, 0);
const diaISO = (offset: number) =>
  toISOLocal(new Date(AGORA.getFullYear(), AGORA.getMonth(), AGORA.getDate() + offset));

describe('EXPERT inclui a conta que vence hoje', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(AGORA);
    for (const k of Object.keys(dados)) delete dados[k];
    dados['contas_bancarias'] = [{ banco: 'X', saldo_atual: 0, saldo_disponivel: 0 }];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('useExpertContext: vencimento hoje entra em "Próximos 7 dias"', async () => {
    dados['contas_pagar'] = [
      {
        id: '1',
        valor: 100,
        data_vencimento: diaISO(0),
        status: 'pendente',
        fornecedor_nome: 'F',
        descricao: 'D',
      },
    ];
    dados['contas_receber'] = [
      { id: '2', valor: 300, data_vencimento: diaISO(0), status: 'pendente', cliente_nome: 'C' },
      { id: '3', valor: 50, data_vencimento: diaISO(7), status: 'pendente', cliente_nome: 'C' },
      { id: '4', valor: 9, data_vencimento: diaISO(8), status: 'pendente', cliente_nome: 'C' },
    ];

    const { result } = renderHook(() => useExpertContext(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const ctx = result.current.resumoFinanceiro.replace(/\u00a0/g, ' ');

    expect(ctx).toContain('Próximos 7 dias: R$ 100,00 (1 títulos)');
    expect(ctx).toContain('Próximos 7 dias: R$ 350,00 (2 títulos)');
  });

  it('analisarFluxo: soma das semanas bate com o total', async () => {
    dados['contas_receber'] = [
      { data_vencimento: diaISO(0), valor: 100 },
      { data_vencimento: diaISO(7), valor: 20 },
      { data_vencimento: diaISO(14), valor: 3 },
    ];
    dados['contas_pagar'] = [{ data_vencimento: diaISO(0), valor: 40 }];

    const r = await analisarFluxo('30');
    const { semanas, totalReceitas, totalDespesas } = r.data as {
      semanas: { semana: number; receitas: number; despesas: number }[];
      totalReceitas: number;
      totalDespesas: number;
    };

    expect(semanas[0]).toEqual({ semana: 1, receitas: 100, despesas: 40 });
    expect(semanas[1].receitas).toBe(20);
    expect(semanas[2].receitas).toBe(3);
    expect(semanas.reduce((s, w) => s + w.receitas, 0)).toBe(totalReceitas);
    expect(semanas.reduce((s, w) => s + w.despesas, 0)).toBe(totalDespesas);
  });
});
