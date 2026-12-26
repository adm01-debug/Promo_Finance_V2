import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-055 — erro do Supabase nunca ignorado em resultado guardado numa variável
 * ou vindo de `Promise.all`. Antes, `r.data ?? []` / `r.count || 0` sem ler
 * `r.error` fazia RLS negada ou falha de rede virar KPI, saldo ou relatório
 * zerado em silêncio. Agora a queryFn lança e a tela entra em estado de erro.
 */

const { from, respostas } = vi.hoisted(() => ({
  from: vi.fn(),
  respostas: new Map<string, unknown>(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
vi.mock('@/lib/supabase-dynamic', () => ({ supabaseDyn: { from } }));

const NEGADO = { data: null, count: null, error: { message: 'permission denied', code: '42501' } };

beforeEach(() => {
  respostas.clear();
  from.mockReset();
  from.mockImplementation((tabela: string) => {
    const alvo: Record<string, unknown> = {};
    for (const m of [
      'select',
      'eq',
      'in',
      'gte',
      'lte',
      'or',
      'not',
      'range',
      'order',
      'limit',
      'maybeSingle',
      'single',
    ]) {
      alvo[m] = () => alvo;
    }
    alvo.then = (ok: (v: unknown) => unknown) => ok(respostas.get(tabela) ?? NEGADO);
    return alvo;
  });
});

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

async function esperaErro(hook: () => { isError: boolean; data: unknown }) {
  const { result } = renderHook(hook, { wrapper: wrapper() });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.data).toBeUndefined();
}

const { useDashboardKPIs } = await import('@/hooks/financial/useDashboardKPIs');
const { useComplianceKpis } = await import('@/hooks/useComplianceKpis');
const { useInsightsIAKpis } = await import('@/hooks/useInsightsIA');
const { useMetricasAprendizadoIA } = await import('@/hooks/useMetricasAprendizadoIA');
const { useCalculadoraDadosReais } = await import('@/hooks/useCalculadoraDadosReais');
const { useRelatorioDetalhado } = await import('@/hooks/useRelatoriosData');
const { useSpedEcfHistorico } = await import('@/hooks/useSpedEcfHistorico');
const { useAuditoriaIA } = await import('@/hooks/useAuditoriaIA');

describe('E-055 — falha do Supabase vira erro, não zero', () => {
  it('useDashboardKPIs (count em variável)', async () => {
    await esperaErro(() => useDashboardKPIs('emp-1'));
  });

  it('useComplianceKpis (Promise.all)', async () => {
    await esperaErro(() => useComplianceKpis());
  });

  it('useInsightsIAKpis (Promise.all)', async () => {
    await esperaErro(() => useInsightsIAKpis());
  });

  it('useMetricasAprendizadoIA (Promise.all)', async () => {
    await esperaErro(() => useMetricasAprendizadoIA());
  });

  it('useCalculadoraDadosReais (Promise.all)', async () => {
    await esperaErro(() => useCalculadoraDadosReais('emp-1', true));
  });

  it('useRelatorioDetalhado (Promise.all)', async () => {
    await esperaErro(() => useRelatorioDetalhado('2026-01-01', '2026-01-31', 'emp-1'));
  });

  it('useSpedEcfHistorico: falha ao ler a empresa não vira CNPJ "—"', async () => {
    respostas.set('sped_contabil_arquivos', { data: [], error: null });
    await esperaErro(() => useSpedEcfHistorico('emp-1'));
  });

  it('useAuditoriaIA: falha nos dados complementares não some em silêncio', async () => {
    respostas.set('historico_conciliacao_ia', {
      data: [{ id: 'h1', aprovado_por: 'u1', transacao_bancaria_id: 't1' }],
      error: null,
    });
    await esperaErro(() => useAuditoriaIA());
  });
});
