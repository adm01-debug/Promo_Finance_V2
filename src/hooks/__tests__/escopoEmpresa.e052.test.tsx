import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-052 — tabelas multi-tenant que eram consultadas sem empresa.
 *
 * Mesmo contrato de E-051: sem empresa ativa nenhuma consulta sai
 * (`supabase.from` não é chamado); com empresa, TODA consulta carrega o
 * filtro da empresa (`empresa_id`, ou `<embed>.empresa_id` quando a tabela
 * não tem a coluna e o recorte vem de um `!inner`).
 */

const { from, empresa, filtros } = vi.hoisted(() => ({
  from: vi.fn(),
  empresa: { atual: null as string | null },
  /** [tabela, coluna, valor] de cada filtro por empresa aplicado. */
  filtros: [] as [string, string, unknown][],
}));

vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: empresa.atual }),
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: empresa.atual }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from,
    auth: { getSession: async () => ({ data: { session: null } }) },
  },
}));
// Base externa indisponível → os hooks de clientes/fornecedores usam o
// fallback local, que é o que lê as tabelas por empresa deste banco.
vi.mock('@/hooks/financial/externalData', () => ({
  fetchExternalData: async () => ({ data: [], total: 0, total_pages: 0, fallback: true }),
  isExternalDataNotConfigured: (r: { fallback?: boolean } | null) => !!r?.fallback,
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function montarFrom() {
  from.mockImplementation((tabela: string) => {
    const q: Record<string, unknown> = {};
    const passa = () => q;
    for (const m of ['select', 'gte', 'lte', 'lt', 'order', 'not', 'is', 'limit', 'range']) {
      q[m] = passa;
    }
    const registra = (col: string, val: unknown) => {
      if (col === 'empresa_id' || col.endsWith('.empresa_id')) filtros.push([tabela, col, val]);
      return q;
    };
    q.eq = registra;
    q.in = registra;
    q.then = (r: (v: unknown) => unknown) => r({ data: [], error: null });
    return q;
  });
}

const scoring = await import('@/hooks/useScoringClientes');
const inad = await import('@/hooks/useInadimplenciaSegmentada');
const { useExpertContext } = await import('@/hooks/useExpertContext');
const cf = await import('@/hooks/financial/useClientesFornecedores');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const hooks: [string, () => unknown][] = [
  ['useScoringClientes', () => scoring.useScoringClientes()],
  ['useInadimplenciaPorRamo', () => inad.useInadimplenciaPorRamo()],
  ['useInadimplenciaPorVendedor', () => inad.useInadimplenciaPorVendedor()],
  ['usePrevisoesInadimplencia', () => inad.usePrevisoesInadimplencia()],
  ['useRamosAtividade', () => inad.useRamosAtividade()],
  ['useExpertContext', () => useExpertContext()],
  ['useClientes (fallback local)', () => cf.useClientes()],
  ['useFornecedores (fallback local)', () => cf.useFornecedores()],
  [
    'useClientesPaginated (fallback local)',
    () => cf.useClientesPaginated({ page: 1, pageSize: 10 }),
  ],
  [
    'useFornecedoresPaginated (fallback local)',
    () => cf.useFornecedoresPaginated({ page: 1, pageSize: 10 }),
  ],
];

const deixarRodar = () => new Promise((r) => setTimeout(r, 20));

beforeEach(() => {
  vi.clearAllMocks();
  filtros.length = 0;
  empresa.atual = null;
  montarFrom();
});

describe('E-052 — escopo de empresa fail-closed', () => {
  describe.each(hooks)('%s', (_nome, usar) => {
    it('sem empresa ativa → supabase.from não é chamado', async () => {
      renderHook(() => usar(), { wrapper });
      await deixarRodar();
      expect(from).not.toHaveBeenCalled();
    });

    it('com empresa ativa → toda consulta filtra pela empresa', async () => {
      empresa.atual = 'e1';
      renderHook(() => usar(), { wrapper });
      await waitFor(() => expect(from).toHaveBeenCalled());
      await deixarRodar();
      expect(filtros).toHaveLength(from.mock.calls.length);
      for (const [, , val] of filtros) expect(val).toBe('e1');
    });
  });

  it('useExpertContext: sem empresa o resumo enviado à IA fica vazio', async () => {
    const { result } = renderHook(() => useExpertContext(), { wrapper });
    await deixarRodar();
    expect(result.current.resumoFinanceiro).toBe('');
  });

  it('useExpertContext: aprovações pendentes recortadas pela conta a pagar da empresa', async () => {
    empresa.atual = 'e1';
    renderHook(() => useExpertContext(), { wrapper });
    await waitFor(() =>
      expect(filtros).toContainEqual(['solicitacoes_aprovacao', 'contas_pagar.empresa_id', 'e1'])
    );
  });
});

describe('E-052 — conciliação', () => {
  it('transações da conta: sem empresa não consulta; com empresa recorta pela conta da empresa', async () => {
    const { carregarTransacoesBanco, buscarConfigConciliacao } =
      await import('@/lib/conciliacao-page-helpers');
    expect(await carregarTransacoesBanco('conta-1', null)).toBeNull();
    // Sem empresa: configuração conservadora (sem aceite automático), sem consulta.
    expect(await buscarConfigConciliacao('conta-1', null)).toMatchObject({
      aceite_automatico: false,
    });
    expect(from).not.toHaveBeenCalled();

    await carregarTransacoesBanco('conta-1', 'e1');
    // A conta é conferida na empresa antes de listar (sem embed: não há FK usável no PostgREST).
    expect(filtros).toContainEqual(['contas_bancarias', 'empresa_id', 'e1']);
  });
});

describe('E-052 — OrcamentoEvento', () => {
  vi.mock('@/components/relatorios/InsightsIA', () => ({ InsightsIA: () => null }));
  vi.mock('@/components/orcamento/OrcamentoKPIs', () => ({ OrcamentoKPIs: () => null }));
  vi.mock('@/components/orcamento/OrcamentoCardsView', () => ({ OrcamentoCardsView: () => null }));
  vi.mock('@/components/orcamento/OrcamentoChartsView', () => ({
    OrcamentoChartsView: () => null,
  }));

  it('sem empresa não consulta; com empresa filtra as três tabelas', async () => {
    const { default: OrcamentoEvento } = await import('@/pages/OrcamentoEvento');
    const { unmount } = render(<OrcamentoEvento />, { wrapper });
    await deixarRodar();
    expect(from).not.toHaveBeenCalled();
    unmount();

    empresa.atual = 'e1';
    render(<OrcamentoEvento />, { wrapper });
    await waitFor(() => expect(from).toHaveBeenCalledTimes(3));
    expect(filtros.map(([t]) => t).sort()).toEqual([
      'centros_custo',
      'contas_pagar',
      'contas_receber',
    ]);
  });

  it('erro de qualquer leitura vira erro da query (não orçamento zerado)', async () => {
    empresa.atual = 'e1';
    from.mockImplementation((tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order']) q[m] = () => q;
      q.then = (r: (v: unknown) => unknown) =>
        r(
          tabela === 'contas_pagar'
            ? { data: null, error: { message: 'RLS', code: '42501' } }
            : { data: [], error: null }
        );
      return q;
    });
    const { default: OrcamentoEvento } = await import('@/pages/OrcamentoEvento');
    const { QueryClient: QC } = await import('@tanstack/react-query');
    const client = new QC({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <OrcamentoEvento />
      </QueryClientProvider>
    );
    await waitFor(() =>
      expect(client.getQueryState(['orcamento-vs-realizado', 'e1'])?.status).toBe('error')
    );
  });
});

describe('useUserEmpresas — vínculo visível com a empresa escondida pela RLS', () => {
  it('mantém o vínculo quando o join com `empresas` volta nulo', async () => {
    // A policy de `empresas` esconde a empresa de visualizador: o embed vem
    // vazio. Antes o vínculo era descartado e a tela caía em "nenhuma empresa
    // vinculada" mesmo com vínculo ativo (E2E auth-admin-rbac, 20 casos).
    from.mockImplementation((tabela: string) => {
      const q: Record<string, unknown> = {};
      const passa = () => q;
      for (const m of ['select', 'eq', 'order', 'limit']) q[m] = passa;
      q.then = (r: (v: unknown) => unknown) =>
        r({
          data:
            tabela === 'user_empresas'
              ? [
                  {
                    id: 'v1',
                    empresa_id: 'emp-1',
                    role: 'visualizador',
                    is_default: true,
                    provisioned_via: 'manual',
                    ativo: true,
                    empresa: null,
                  },
                ]
              : [],
          error: null,
        });
      return q;
    });

    const { useUserEmpresas } = await import('@/hooks/useUserEmpresas');
    const { result } = renderHook(() => useUserEmpresas(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0]).toMatchObject({
      id: 'v1',
      empresa_id: 'emp-1',
      role: 'visualizador',
    });
  });
});
