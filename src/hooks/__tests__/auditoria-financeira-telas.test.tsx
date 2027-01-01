/**
 * As telas que leem `auditoria_financeira` pediam o que o banco não tem: o vínculo
 * com `profiles` (a API recusa a consulta inteira) e as colunas `user_email` e `acao`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

type Chamada = { tabela: string; metodo: string; args: unknown[] };
const { chamadas, linhas } = vi.hoisted(() => ({
  chamadas: [] as Chamada[],
  linhas: {} as Record<string, unknown[]>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of [
        'select',
        'order',
        'limit',
        'range',
        'gte',
        'lte',
        'eq',
        'in',
        'or',
        'not',
      ]) {
        q[m] = (...args: unknown[]) => {
          chamadas.push({ tabela, metodo: m, args });
          return q;
        };
      }
      q.then = (r: (v: unknown) => unknown) =>
        r({ data: linhas[tabela] ?? [], error: null, count: (linhas[tabela] ?? []).length });
      return q;
    },
  },
}));

const { useAuditoriaLancamentos } = await import('@/hooks/useAuditoriaLancamentos');
const { useTrilhaAuditoria, fetchTrilhaCompleto, fetchUsuariosTrilha } =
  await import('@/hooks/useTrilhaAuditoria');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  chamadas.length = 0;
  linhas.auditoria_financeira = [
    { id: '1', user_id: 'u1', dados_novos: { empresa_id: 'e1' } },
    { id: '2', user_id: 'u2', dados_novos: { empresa_id: 'e1' } },
    { id: '3', user_id: null, dados_novos: { empresa_id: 'e1' } },
  ];
  linhas.profiles = [{ id: 'u1', full_name: 'Ana', email: 'ana@teste.invalid' }];
});

const ESPERADO = ['Ana', 'Outro usuário', 'Sistema'];

describe('telas da auditoria financeira', () => {
  it('auditoria de lançamentos busca o nome à parte, sem pedir vínculo que não existe', async () => {
    const { result } = renderHook(() => useAuditoriaLancamentos({ empresaId: 'e1' }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((r) => r.usuario)).toEqual(ESPERADO);
    const select = chamadas.find((c) => c.tabela === 'auditoria_financeira');
    expect(select?.args[0]).toBe('*');
  });

  it('trilha financeira mostra quem mexeu, na tela e na exportação', async () => {
    const { result } = renderHook(() => useTrilhaAuditoria('financeira', {}), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rows.map((r) => r.usuario)).toEqual(ESPERADO);
    const { rows } = await fetchTrilhaCompleto('financeira', {});
    expect(rows.map((r) => r.usuario)).toEqual(ESPERADO);
  });

  it('trilha financeira não consulta coluna inexistente', async () => {
    expect(await fetchUsuariosTrilha('financeira')).toEqual([]);
    await fetchTrilhaCompleto('financeira', { busca: 'x', usuario: 'ana@teste.invalid' });
    expect(JSON.stringify(chamadas)).not.toMatch(/user_email|\bacao\.ilike/);
  });
});
