import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-044 — Clientes e Fornecedores paginados mantêm a página atual na tela ao
 * paginar (`isPlaceholderData` = "Atualizando…"), em vez de trocar a tabela
 * inteira pelo skeleton e sumir com a paginação (o foco do botão caía no body).
 */

const { pendentes, empresa } = vi.hoisted(() => ({
  pendentes: new Map<string, (v: unknown) => void>(),
  empresa: { id: 'emp-a' },
}));

vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: empresa.id }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/financial/externalData', () => ({
  isExternalDataNotConfigured: () => false,
  fetchExternalData: (p: { tabela: string; page: number }) =>
    new Promise((resolve) => pendentes.set(`${empresa.id}:${p.tabela}:${p.page}`, resolve)),
}));

const { useClientesPaginated, useFornecedoresPaginated } =
  await import('@/hooks/financial/useClientesFornecedores');
const { StandardTableCard } = await import('@/components/shared/StandardTableCard');
const { queryClient } = await import('@/lib/queryClient');

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { ...queryClient.getDefaultOptions().queries, retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const resolver = (chave: string, linhas: unknown[]) =>
  pendentes.get(chave)?.({ data: linhas, total: 30, total_pages: 3 });

beforeEach(() => {
  pendentes.clear();
  empresa.id = 'emp-a';
});

describe.each([
  ['clientes', useClientesPaginated],
  ['fornecedores', useFornecedoresPaginated],
] as const)('E-044 — %s paginado', (tabela, useHook) => {
  it('trocar de página mantém a anterior como "atualizando" (sem voltar a isLoading)', async () => {
    const { result, rerender } = renderHook(
      ({ page }: { page: number }) => useHook({ page, pageSize: 10 }),
      { wrapper: wrapper(), initialProps: { page: 1 } }
    );
    await waitFor(() => expect(pendentes.has(`emp-a:${tabela}:1`)).toBe(true));
    resolver(`emp-a:${tabela}:1`, [{ id: '1' }]);
    await waitFor(() => expect(result.current.data?.totalCount).toBe(30));

    rerender({ page: 2 });
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(true));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data?.data).toEqual([{ id: '1' }]);

    resolver(`emp-a:${tabela}:2`, [{ id: '2' }]);
    await waitFor(() => expect(result.current.data?.data).toEqual([{ id: '2' }]));
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('trocar de empresa não exibe a lista da empresa anterior', async () => {
    const { result, rerender } = renderHook(() => useHook({ page: 1, pageSize: 10 }), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(pendentes.has(`emp-a:${tabela}:1`)).toBe(true));
    resolver(`emp-a:${tabela}:1`, [{ id: '1' }]);
    await waitFor(() => expect(result.current.data?.totalCount).toBe(30));

    empresa.id = 'emp-b';
    rerender();
    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.data).toBeUndefined();
  });
});

describe('E-044 — StandardTableCard atualizando', () => {
  it('mantém tabela e paginação na tela e anuncia "Atualizando…"', () => {
    render(
      <StandardTableCard
        isUpdating
        pagination={{
          currentPage: 2,
          totalPages: 3,
          pageSize: 10,
          totalItems: 30,
          onPageChange: () => undefined,
          onPageSizeChange: () => undefined,
        }}
      >
        <table aria-label="lista" />
      </StandardTableCard>
    );
    expect(screen.getByRole('status')).toHaveTextContent('Atualizando…');
    expect(screen.getByRole('table', { name: 'lista' })).toBeInTheDocument();
    expect(screen.getByText('11-20 de 30 itens')).toBeInTheDocument();
  });
});
