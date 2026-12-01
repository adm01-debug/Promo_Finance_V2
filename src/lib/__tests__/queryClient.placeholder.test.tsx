import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { queryClient, manterPaginaAnterior } from '@/lib/queryClient';

/**
 * E-044 — `placeholderData` só nas listas paginadas.
 *
 * O default global `(prev) => prev` fazia toda troca de filtro mostrar os
 * dados do filtro anterior com `isLoading=false`. Agora o default não tem
 * placeholder; a lista paginada mantém a página anterior marcada como
 * `isPlaceholderData` ("Atualizando…"), e nunca entre escopos de empresa.
 */

function novoCliente() {
  return new QueryClient({
    defaultOptions: { queries: { ...queryClient.getDefaultOptions().queries, retry: false } },
  });
}

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

/** queryFn que só resolve quando o teste mandar (para observar o estado intermediário). */
function controlavel() {
  const pendentes = new Map<string, (v: string[]) => void>();
  const fn = (chave: string) =>
    new Promise<string[]>((resolve) => {
      pendentes.set(chave, resolve);
    });
  const resolver = (chave: string, v: string[]) => pendentes.get(chave)?.(v);
  return { fn, resolver };
}

describe('E-044 placeholderData', () => {
  it('o QueryClient global não tem placeholderData no default', () => {
    expect(queryClient.getDefaultOptions().queries?.placeholderData).toBeUndefined();
  });

  it('query comum: trocar o filtro volta ao estado de carregamento (sem dados do filtro anterior)', async () => {
    const { fn, resolver } = controlavel();
    const client = novoCliente();
    const { result, rerender } = renderHook(
      ({ filtro }: { filtro: string }) =>
        useQuery({ queryKey: ['lista', filtro], queryFn: () => fn(filtro) }),
      { wrapper: wrapper(client), initialProps: { filtro: 'pendente' } }
    );
    resolver('pendente', ['A']);
    await waitFor(() => expect(result.current.data).toEqual(['A']));

    rerender({ filtro: 'pago' });
    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('lista paginada: trocar de página mantém a anterior como "atualizando"', async () => {
    const { fn, resolver } = controlavel();
    const client = novoCliente();
    const { result, rerender } = renderHook(
      ({ pagina, empresa }: { pagina: number; empresa: string }) =>
        useQuery({
          queryKey: ['contas-pagar', 'paginated', pagina, empresa],
          queryFn: () => fn(`${empresa}:${pagina}`),
          meta: { escopo: empresa },
          placeholderData: manterPaginaAnterior(empresa),
        }),
      { wrapper: wrapper(client), initialProps: { pagina: 1, empresa: 'emp-a' } }
    );
    resolver('emp-a:1', ['A1']);
    await waitFor(() => expect(result.current.data).toEqual(['A1']));

    rerender({ pagina: 2, empresa: 'emp-a' });
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(true));
    expect(result.current.data).toEqual(['A1']);
    expect(result.current.isLoading).toBe(false);

    resolver('emp-a:2', ['A2']);
    await waitFor(() => expect(result.current.data).toEqual(['A2']));
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('lista paginada: trocar de empresa NÃO exibe a lista da empresa anterior', async () => {
    const { fn, resolver } = controlavel();
    const client = novoCliente();
    const { result, rerender } = renderHook(
      ({ pagina, empresa }: { pagina: number; empresa: string }) =>
        useQuery({
          queryKey: ['contas-pagar', 'paginated', pagina, empresa],
          queryFn: () => fn(`${empresa}:${pagina}`),
          meta: { escopo: empresa },
          placeholderData: manterPaginaAnterior(empresa),
        }),
      { wrapper: wrapper(client), initialProps: { pagina: 1, empresa: 'emp-a' } }
    );
    resolver('emp-a:1', ['A1']);
    await waitFor(() => expect(result.current.data).toEqual(['A1']));

    rerender({ pagina: 1, empresa: 'emp-b' });
    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPlaceholderData).toBe(false);
  });
});
