import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * Histórico de manifestações vem de `nfe_eventos` (banco), não do sessionStorage.
 * A tabela não tem `empresa_id`: só entram eventos cujas chaves pertencem a NF-e
 * recebidas da empresa selecionada.
 */

const { chamadas, respostas, empresa } = vi.hoisted(() => ({
  chamadas: [] as { tabela: string; op: string; args: unknown[] }[],
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
  empresa: { id: 'e1' as string | null },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const op of ['select', 'eq', 'in', 'order', 'limit']) {
        q[op] = (...args: unknown[]) => {
          chamadas.push({ tabela, op, args });
          return q;
        };
      }
      q.then = (r: (v: unknown) => unknown) => r(respostas[tabela]);
      return q;
    },
  },
}));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: empresa.id }),
}));

const { useNfeEventos } = await import('@/hooks/useNfeEventos');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const evento = (id: string, chave: string, extra: Record<string, unknown> = {}) => ({
  id,
  chave_acesso: chave,
  tipo_evento: '210210',
  codigo_evento: '210210',
  sequencial: 1,
  data_evento: '2026-11-01T10:00:00Z',
  protocolo: '891260000000001',
  justificativa: null,
  status_retorno: '135',
  motivo_retorno: 'Evento registrado e vinculado a NF-e',
  created_at: '2026-11-01T10:00:00Z',
  ...extra,
});

beforeEach(() => {
  chamadas.length = 0;
  empresa.id = 'e1';
  respostas.nfe_eventos = { data: [], error: null };
  respostas.nfe_recebidas = { data: [], error: null };
});

describe('useNfeEventos', () => {
  it('lê nfe_eventos por data_evento desc e só devolve eventos de NF-e da empresa', async () => {
    respostas.nfe_eventos = {
      data: [evento('1', 'A'.repeat(44)), evento('2', 'B'.repeat(44))],
      error: null,
    };
    respostas.nfe_recebidas = {
      data: [{ chave_acesso: 'A'.repeat(44), numero: '123', serie: '1', razao_emitente: 'Forn X' }],
      error: null,
    };

    const { result } = renderHook(() => useNfeEventos(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0]).toMatchObject({
      id: '1',
      numero: '123',
      serie: '1',
      razao_emitente: 'Forn X',
    });
    expect(chamadas).toContainEqual({
      tabela: 'nfe_eventos',
      op: 'order',
      args: ['data_evento', { ascending: false }],
    });
    expect(chamadas).toContainEqual({
      tabela: 'nfe_recebidas',
      op: 'eq',
      args: ['empresa_id', 'e1'],
    });
  });

  it('filtra por tipo no servidor, exceto "todos"', async () => {
    const { result } = renderHook(() => useNfeEventos({ tipo: '210240' }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(chamadas).toContainEqual({
      tabela: 'nfe_eventos',
      op: 'eq',
      args: ['tipo_evento', '210240'],
    });

    chamadas.length = 0;
    const todos = renderHook(() => useNfeEventos({ tipo: 'todos' }), { wrapper });
    await waitFor(() => expect(todos.result.current.isSuccess).toBe(true));
    expect(chamadas.some((c) => c.op === 'eq' && c.args[0] === 'tipo_evento')).toBe(false);
  });

  it('sem eventos não consulta nfe_recebidas', async () => {
    const { result } = renderHook(() => useNfeEventos(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(chamadas.some((c) => c.tabela === 'nfe_recebidas')).toBe(false);
  });

  it('consulta nfe_recebidas em lotes de 50 chaves', async () => {
    respostas.nfe_eventos = {
      data: Array.from({ length: 120 }, (_, i) => evento(String(i), String(i).padStart(44, '0'))),
      error: null,
    };
    const { result } = renderHook(() => useNfeEventos(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const lotes = chamadas.filter((c) => c.tabela === 'nfe_recebidas' && c.op === 'in');
    expect(lotes.map((l) => (l.args[1] as string[]).length)).toEqual([50, 50, 20]);
  });

  it('sem empresa selecionada nenhuma requisição sai', () => {
    empresa.id = null;
    renderHook(() => useNfeEventos(), { wrapper });
    expect(chamadas).toHaveLength(0);
  });

  it('propaga erro do banco', async () => {
    respostas.nfe_eventos = { data: null, error: new Error('permission denied') };
    const { result } = renderHook(() => useNfeEventos(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('permission denied');
  });
});
