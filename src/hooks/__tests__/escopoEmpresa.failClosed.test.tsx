import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-051 — escopo de empresa "fail-closed".
 *
 * Antes, `if (empresaId) q = q.eq('empresa_id', …)` deixava a consulta sair
 * sem filtro enquanto a empresa não estava definida, e a RLS devolvia todas as
 * empresas acessíveis misturadas. Agora: sem empresa → `supabase.from` não é
 * chamado; com empresa → o filtro de empresa sempre vai na consulta.
 */

const mockUseAuth = vi.fn();
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockUseAuth() }));

/** Filtros de empresa aplicados: [tabela, método, valor]. */
const filtrosEmpresa: [string, string, unknown][] = [];

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => {
  const canal = { on: () => canal, subscribe: () => canal };
  return {
    supabase: {
      from,
      channel: () => canal,
      removeChannel: () => undefined,
    },
  };
});

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() } }));

function montarFrom() {
  from.mockImplementation((tabela: string) => {
    const alvo: Record<string, unknown> = {};
    const passa = () => alvo;
    for (const m of ['select', 'gte', 'lte', 'lt', 'order', 'or', 'not', 'is', 'limit', 'range']) {
      alvo[m] = passa;
    }
    alvo.eq = (col: string, val: unknown) => {
      if (col === 'empresa_id') filtrosEmpresa.push([tabela, 'eq', val]);
      return alvo;
    };
    alvo.in = (col: string, val: unknown) => {
      if (col === 'empresa_id') filtrosEmpresa.push([tabela, 'in', val]);
      return alvo;
    };
    alvo.then = (r: (v: unknown) => unknown) => r({ data: [], error: null });
    return alvo;
  });
}

const cobrancas = await import('@/hooks/useCobrancas');
const fluxo = await import('@/hooks/useFluxoCaixa');
const { useConciliacoes } = await import('@/hooks/useExtratoWebhooks');
const { useTransferencias } = await import('@/hooks/useFinancialOperations');
const { useRegimesEspeciaisEmpresa } = await import('@/hooks/useRegimesEspeciais');
const { useAlertasTributarios } = await import('@/hooks/useAlertasTributarios');
const relatorios = await import('@/hooks/useRelatoriosData');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Hooks que leem a empresa ativa de useAuth().currentEmpresaId. */
const hooksDaEmpresaAtiva: [string, () => unknown][] = [
  ['useContasVencidas', () => cobrancas.useContasVencidas()],
  ['useCobrancaKPIs', () => cobrancas.useCobrancaKPIs()],
  ['useAgingData', () => cobrancas.useAgingData()],
  ['useTopDevedores', () => cobrancas.useTopDevedores()],
  ['useEtapasCobranca', () => cobrancas.useEtapasCobranca()],
  ['useReguaCobrancaStatus', () => cobrancas.useReguaCobrancaStatus()],
  ['useFluxoCaixaKPIs', () => fluxo.useFluxoCaixaKPIs()],
  ['useFluxoCaixaProjetado', () => fluxo.useFluxoCaixaProjetado()],
];

/** Hooks que recebem o escopo por parâmetro (id único ou lista). */
const hooksPorParametro: [string, (escopo: string | string[] | undefined) => unknown][] = [
  ['useConciliacoes', (e) => useConciliacoes(e as string | undefined)],
  ['useTransferencias', (e) => useTransferencias(e as string | undefined)],
  ['useRegimesEspeciaisEmpresa', (e) => useRegimesEspeciaisEmpresa(e as string | undefined)],
  ['useAlertasTributarios', (e) => useAlertasTributarios(e)],
  ['useComparativoPeriodos', (e) => relatorios.useComparativoPeriodos(1, e)],
  ['useFluxoMensal', (e) => relatorios.useFluxoMensal(1, e)],
  ['useDespesasPorCategoria', (e) => relatorios.useDespesasPorCategoria(e)],
  ['useReceitasPorCliente', (e) => relatorios.useReceitasPorCliente(6, e)],
  ['useInadimplenciaPorMes', (e) => relatorios.useInadimplenciaPorMes(1, e)],
  ['useRelatorioKPIs', (e) => relatorios.useRelatorioKPIs('2026-01-01', '2026-01-31', e)],
  ['useRelatorioDetalhado', (e) => relatorios.useRelatorioDetalhado('2026-01-01', '2026-01-31', e)],
];

/** Hooks multiempresa: aceitam a lista explícita da visão "Todas". */
const hooksMultiempresa = new Set([
  'useAlertasTributarios',
  'useComparativoPeriodos',
  'useFluxoMensal',
  'useDespesasPorCategoria',
  'useReceitasPorCliente',
  'useInadimplenciaPorMes',
  'useRelatorioKPIs',
  'useRelatorioDetalhado',
]);

/** Espera o React Query ter chance de disparar a consulta. */
const deixarRodar = () => new Promise((r) => setTimeout(r, 20));

describe('E-051 — escopo de empresa fail-closed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    filtrosEmpresa.length = 0;
    montarFrom();
    mockUseAuth.mockReturnValue({ currentEmpresaId: null });
  });

  describe.each(hooksDaEmpresaAtiva)('%s', (_nome, usar) => {
    it('sem empresa ativa → supabase.from não é chamado', async () => {
      renderHook(() => usar(), { wrapper });
      await deixarRodar();
      expect(from).not.toHaveBeenCalled();
    });

    it('com empresa ativa → toda consulta filtra pela empresa', async () => {
      mockUseAuth.mockReturnValue({ currentEmpresaId: 'e1' });
      renderHook(() => usar(), { wrapper });
      await waitFor(() => expect(from).toHaveBeenCalled());
      await deixarRodar();
      expect(filtrosEmpresa).toHaveLength(from.mock.calls.length);
      for (const [, , val] of filtrosEmpresa) expect(val).toBe('e1');
    });
  });

  describe.each(hooksPorParametro)('%s', (nome, usar) => {
    const semEmpresa: [string, string | string[] | undefined][] = hooksMultiempresa.has(nome)
      ? [
          ['undefined', undefined],
          ["'all' sem lista", 'all'],
          ['lista vazia', []],
        ]
      : [
          ['undefined', undefined],
          ['string vazia', ''],
        ];

    it.each(semEmpresa)('sem empresa (%s) → supabase.from não é chamado', async (_c, escopo) => {
      renderHook(() => usar(escopo), { wrapper });
      await deixarRodar();
      expect(from).not.toHaveBeenCalled();
    });

    it('com empresa → toda consulta filtra pela empresa', async () => {
      renderHook(() => usar('e1'), { wrapper });
      await waitFor(() => expect(from).toHaveBeenCalled());
      await deixarRodar();
      expect(filtrosEmpresa).toHaveLength(from.mock.calls.length);
      for (const [, metodo, val] of filtrosEmpresa) {
        expect(metodo === 'eq' ? val : (val as string[]).join(',')).toBe('e1');
      }
    });

    if (hooksMultiempresa.has(nome)) {
      it('visão "Todas" → filtra pela lista explícita de empresas', async () => {
        renderHook(() => usar(['e1', 'e2']), { wrapper });
        await waitFor(() => expect(from).toHaveBeenCalled());
        await deixarRodar();
        expect(filtrosEmpresa).toHaveLength(from.mock.calls.length);
        for (const [, metodo, val] of filtrosEmpresa) {
          expect(metodo).toBe('in');
          expect(val).toEqual(['e1', 'e2']);
        }
      });
    }
  });
});
