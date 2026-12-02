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
vi.mock('@/contexts/useEmpresaScope', () => ({ useEmpresaScope: () => mockUseAuth() }));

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
    for (const m of [
      'select',
      'gte',
      'lte',
      'lt',
      'gt',
      'order',
      'not',
      'is',
      'limit',
      'range',
      'maybeSingle',
    ]) {
      alvo[m] = passa;
    }
    alvo.eq = (col: string, val: unknown) => {
      if (col === 'empresa_id') filtrosEmpresa.push([tabela, 'eq', val]);
      return alvo;
    };
    // `usePlanoContas` filtra por `.or('empresa_id.eq.<id>,empresa_id.is.null')`
    // para trazer também as contas globais: o id vai extraído da expressão.
    alvo.or = (expr: unknown) => {
      // `valorPostgrest` entrega o id entre aspas (evita injeção no filtro).
      const m = typeof expr === 'string' && expr.match(/empresa_id\.eq\."?([^",)]+)"?/);
      if (m) filtrosEmpresa.push([tabela, 'or', m[1]]);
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
const { useRetencoesFonte } = await import('@/hooks/useRetencoesFonte');
const { useOperacoesTributaveis } = await import('@/hooks/useOperacoesTributaveis');
const { useIRPJCSLL } = await import('@/hooks/useIRPJCSLL');
const { usePerDcomp } = await import('@/hooks/usePerDcomp');
const { useSplitPayment } = await import('@/hooks/useSplitPayment');
const { useRelatoriosTributariosAgendados } =
  await import('@/hooks/useRelatoriosTributariosAgendados');
const { useCreditosTributarios } = await import('@/hooks/useCreditosTributarios');
const { useApuracoesTributarias } = await import('@/hooks/useApuracoesTributarias');
const { useAuditoriaCompliance } = await import('@/hooks/useAuditoriaCompliance');
const { useReformaTributaria } = await import('@/hooks/useReformaTributaria');
const { useCertificadosDigitais } = await import('@/hooks/useCertificadosDigitais');
const { useNfeRecebidas } = await import('@/hooks/useNfeRecebidas');
const aprovacoes = await import('@/hooks/useAprovacoes');
const { useAcoesRecomendadas } = await import('@/hooks/useAcoesRecomendadas');
const { useHealthScoreOperacional } = await import('@/hooks/useHealthScoreOperacional');
const { useAuditoriaLancamentos } = await import('@/hooks/useAuditoriaLancamentos');
const alertas = await import('@/hooks/useAlertas');
const views = await import('@/hooks/useViews');
const regua = await import('@/hooks/useReguaCobranca');
const { usePlanoContas } = await import('@/hooks/usePlanoContas');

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
  ['useNfeRecebidas', () => useNfeRecebidas()],
  ['useAlertas', () => alertas.useAlertas()],
  ['useAlertasNaoLidos', () => alertas.useAlertasNaoLidos()],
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
  ['useRetencoesFonte', (e) => useRetencoesFonte(e as string | undefined)],
  ['useOperacoesTributaveis', (e) => useOperacoesTributaveis(e as string | undefined)],
  ['useIRPJCSLL', (e) => useIRPJCSLL(e as string | undefined)],
  ['usePerDcomp', (e) => usePerDcomp(e as string | undefined)],
  ['useSplitPayment', (e) => useSplitPayment(e as string | undefined)],
  [
    'useRelatoriosTributariosAgendados',
    (e) => useRelatoriosTributariosAgendados(e as string | undefined),
  ],
  ['useCreditosTributarios', (e) => useCreditosTributarios(e as string | undefined)],
  ['useApuracoesTributarias', (e) => useApuracoesTributarias(e)],
  ['useAuditoriaCompliance', (e) => useAuditoriaCompliance(e)],
  ['useReformaTributaria', (e) => useReformaTributaria(e)],
  ['useCertificadosDigitais', (e) => useCertificadosDigitais(e)],
  [
    'useConfiguracaoAprovacaoEditavel',
    (e) => aprovacoes.useConfiguracaoAprovacaoEditavel(e as string | undefined),
  ],
  ['useFluxosNiveis', (e) => aprovacoes.useFluxosNiveis(e as string | undefined)],
  ['useAcoesRecomendadas', (e) => useAcoesRecomendadas(e)],
  ['useHealthScoreOperacional', (e) => useHealthScoreOperacional(e as string | undefined)],
  [
    'useAuditoriaLancamentos',
    (e) => useAuditoriaLancamentos({ empresaId: e as string | undefined }),
  ],
  ['useSaldosContas', (e) => views.useSaldosContas(e as string | undefined)],
  ['useDREMensal', (e) => views.useDREMensal(e as string | undefined)],
  ['useFluxoCaixaView', (e) => views.useFluxoCaixaView(e as string | undefined)],
  ['useFluxoCaixaDiario', (e) => views.useFluxoCaixaDiario(e as string | undefined)],
  ['useDSOAging', (e) => views.useDSOAging(e as string | undefined)],
  ['useGastosCentroCusto', (e) => views.useGastosCentroCusto(e as string | undefined)],
  ['useMetricasCobranca', (e) => views.useMetricasCobranca(e as string | undefined)],
  ['useTransferenciasPainel', (e) => views.useTransferenciasPainel(e as string | undefined)],
  ['useReguaCobranca', (e) => regua.useReguaCobranca(e as string | undefined)],
  ['useTemplatesCobranca', (e) => regua.useTemplatesCobranca(e as string | undefined)],
  ['useExecucoesCobranca', (e) => regua.useExecucoesCobranca(e as string | undefined)],
  ['usePlanoContas', (e) => usePlanoContas(e as string | undefined)],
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
  'useApuracoesTributarias',
  'useAuditoriaCompliance',
  'useReformaTributaria',
  'useCertificadosDigitais',
  'useAcoesRecomendadas',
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
        expect(metodo === 'in' ? (val as string[]).join(',') : val).toBe('e1');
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
