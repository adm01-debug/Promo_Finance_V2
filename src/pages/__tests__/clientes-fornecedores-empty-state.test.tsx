/**
 * Etapa 160 (ACH-UI-08) — o estado vazio de Clientes e Fornecedores distingue
 * "base vazia" de "busca sem correspondência". A filtragem é no servidor, então
 * a distinção vem de `filtroAtivo` (hasActiveFilters || busca digitada).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/hooks/AuthProvider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const paginatedState = { data: [], totalCount: 0, isLoading: false, isPlaceholderData: false };

vi.mock('@/hooks/useFinancialData', () => ({
  useClientesPaginated: () => paginatedState,
  useFornecedoresPaginated: () => paginatedState,
  useClientes: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
  useFornecedores: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
}));

vi.mock('@/hooks/useManagedFilters', () => ({
  useManagedFilters: (opts: {
    defaults: Record<string, unknown>;
    localStorageKey?: string;
  }) => ({
    values: opts.defaults,
    setValues: vi.fn(),
    setField: vi.fn(),
    resetToDefaults: vi.fn(),
    hasActive: false,
    activeCount: 0,
    isHydrated: true,
    performClear: vi.fn(),
    restoreSnapshot: vi.fn(),
    helpers: {},
    localStorageKey: opts.localStorageKey,
    extraLocalStorageKeys: [],
  }),
}));

import Clientes from '../Clientes';
import Fornecedores from '../Fornecedores';

function renderPage(node: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <TooltipProvider>{node}</TooltipProvider>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => localStorage.clear());

describe('Clientes — estado vazio (etapa 160)', () => {
  it('sem busca e sem filtro diz que a base está vazia', () => {
    renderPage(<Clientes />);
    expect(screen.getByText('Nenhum cliente cadastrado')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum cliente encontrado')).not.toBeInTheDocument();
  });

  it('com busca digitada diz que a busca não encontrou', async () => {
    renderPage(<Clientes />);
    fireEvent.change(screen.getByPlaceholderText(/buscar/i), { target: { value: 'xpto' } });
    expect(await screen.findByText('Nenhum cliente encontrado')).toBeInTheDocument();
    expect(screen.getByText('Tente ajustar os filtros de busca')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum cliente cadastrado')).not.toBeInTheDocument();
  });
});

describe('Fornecedores — estado vazio (etapa 160)', () => {
  it('sem busca e sem filtro diz que a base está vazia', () => {
    renderPage(<Fornecedores />);
    expect(screen.getByText('Nenhum fornecedor cadastrado')).toBeInTheDocument();
  });

  it('com busca digitada diz que a busca não encontrou', async () => {
    renderPage(<Fornecedores />);
    fireEvent.change(screen.getByPlaceholderText(/buscar/i), { target: { value: 'xpto' } });
    expect(await screen.findByText('Nenhum fornecedor encontrado')).toBeInTheDocument();
    expect(screen.getByText('Tente ajustar os filtros de busca')).toBeInTheDocument();
  });
});
