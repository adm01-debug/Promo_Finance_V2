/**
 * E-118 - nas telas que listavam sem estado de erro, consulta com falha mostra
 * ErrorState com "Tentar novamente" (e o retry refaz a consulta), em vez de
 * "nenhum item"/KPIs zerados. Hooks de dados mockados em estado de erro.
 */
import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refetch, erro } = vi.hoisted(() => ({
  refetch: vi.fn(),
  erro: new Error('permission denied for table'),
}));

const falha = () => ({
  data: undefined,
  isLoading: false,
  isError: true,
  error: erro,
  refetch,
});
const ok = () => ({ data: undefined, isLoading: false, isError: false, error: null, refetch });
const mutacao = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });

vi.mock('@/integrations/supabase/client', () => {
  // Cadeia do PostgREST que resolve com { error } (o cliente não lança).
  const cadeia: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) cadeia[m] = () => cadeia;
  cadeia.then = (r: (v: unknown) => unknown) =>
    Promise.resolve({ data: null, error: erro }).then(r);
  return { supabase: { from: () => cadeia } };
});
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u-1' }, currentEmpresaId: 'emp-1', isAdmin: true }),
}));
// E-052: OrcamentoEvento só consulta com empresa ativa no escopo.
vi.mock('@/contexts/useEmpresaScope', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/contexts/useEmpresaScope')>()),
  useEmpresaScope: () => ({ currentEmpresaId: 'emp-1' }),
}));
vi.mock('@/hooks/useCobrancas', () => ({
  useCobrancaKPIs: ok,
  useAgingData: falha,
  useTopDevedores: ok,
  useEtapasCobranca: ok,
}));
vi.mock('@/hooks/useAlertas', () => ({
  useAlertas: falha,
  useMarcarAlertaComoLido: mutacao,
  useMarcarTodosAlertasComoLidos: mutacao,
}));
vi.mock('@/hooks/financial/useContasPagar', () => ({ useContasPagar: falha }));
vi.mock('@/hooks/financial/useContasReceber', () => ({ useContasReceber: ok }));
vi.mock('@/hooks/useBoletos', () => ({
  useBoletos: () => ({
    boletos: [],
    isLoading: false,
    error: erro,
    refetch,
    stats: { total: 0, totalPago: 0, totalPendente: 0, totalVencido: 0 },
    empresas: [],
    contasBancarias: [],
  }),
}));
vi.mock('@/hooks/useFinancialData', () => ({
  useContasBancarias: ok,
  useContasReceber: ok,
  useContasPagar: ok,
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: falha,
  useExcluirEmpresa: mutacao,
  useReativarEmpresa: mutacao,
  useDefinirEmpresaPadrao: mutacao,
}));
vi.mock('@/hooks/useAuditoriaIA', () => ({ useAuditoriaIA: falha }));
vi.mock('@/components/auth/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useManagedFilters', () => ({
  useManagedFilters: () => ({
    values: { userFilter: '', cnpjFilter: '', transacaoFilter: '', acaoFilter: 'all' },
    setField: vi.fn(),
    hasActive: false,
  }),
}));
vi.mock('@/hooks/useSSO', () => ({
  useSSOProviders: falha,
  useDeleteSSOProvider: mutacao,
  useToggleSSOProvider: mutacao,
}));
vi.mock('@/hooks/useFluxoCaixaPage', () => ({
  useFluxoCaixaPage: () => ({ error: erro, handleRefresh: refetch }),
}));

let queryClient: QueryClient;
function renderiza(ui: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

function confereErro(titulo: string | RegExp) {
  expect(screen.getByText(titulo)).toBeInTheDocument();
  expect(screen.getByText(/permission denied for table/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(refetch).toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('erro de consulta não vira lista vazia (E-118)', () => {
  it('Alertas', async () => {
    const { default: Alertas } = await import('@/pages/Alertas');
    renderiza(<Alertas />);
    confereErro('Não foi possível carregar os alertas');
    expect(screen.queryByText(/Nenhum alerta/i)).not.toBeInTheDocument();
  });

  it('Financeiro (uma das três consultas falhando já bloqueia os KPIs)', async () => {
    const { default: Financeiro } = await import('@/pages/Financeiro');
    renderiza(<Financeiro />);
    confereErro('Não foi possível carregar a visão financeira');
    expect(screen.queryByText('A Pagar (em aberto)')).not.toBeInTheDocument();
  });

  it('Empresas', async () => {
    const { default: Empresas } = await import('@/pages/Empresas');
    renderiza(<Empresas />);
    confereErro('Não foi possível carregar as empresas');
  });

  it('Boletos', async () => {
    const { default: Boletos } = await import('@/pages/Boletos');
    renderiza(<Boletos />);
    confereErro('Não foi possível carregar os boletos');
    expect(screen.queryByText(/boletos encontrados/)).not.toBeInTheDocument();
  });

  it('FluxoCaixa', async () => {
    const { default: FluxoCaixa } = await import('@/pages/FluxoCaixa');
    renderiza(<FluxoCaixa />);
    confereErro('Não foi possível carregar o fluxo de caixa');
  });

  it('AuditoriaIA', async () => {
    const { default: AuditoriaIA } = await import('@/pages/admin/AuditoriaIA');
    renderiza(<AuditoriaIA />);
    confereErro('Não foi possível carregar a auditoria da IA');
  });

  it('OrcamentoEvento (erro do Supabase agora é lançado pela consulta)', async () => {
    const { default: OrcamentoEvento } = await import('@/pages/OrcamentoEvento');
    renderiza(<OrcamentoEvento />);
    expect(
      await screen.findByText('Não foi possível carregar o orçamento do evento')
    ).toBeInTheDocument();
    expect(screen.getByText(/permission denied for table/)).toBeInTheDocument();
  });

  it('Cobrancas: painel do dashboard troca KPIs/aging por erro', async () => {
    const { default: Cobrancas } = await import('@/pages/Cobrancas');
    renderiza(<Cobrancas />);
    confereErro('Não foi possível carregar o painel de cobrança');
    expect(screen.queryByText('Aging de Inadimplência')).not.toBeInTheDocument();
  });

  it('SSO (lista de provedores)', async () => {
    const { SSOProvidersList } = await import('@/components/admin/sso/SSOProvidersList');
    renderiza(<SSOProvidersList onEdit={vi.fn()} onCreate={vi.fn()} />);
    confereErro('Não foi possível carregar os provedores SSO');
    expect(screen.queryByText('Nenhum provedor SSO configurado')).not.toBeInTheDocument();
  });
});
