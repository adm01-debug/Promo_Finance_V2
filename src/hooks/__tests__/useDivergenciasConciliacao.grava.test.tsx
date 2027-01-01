import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const updateSpy = vi.fn();
const rpcSpy = vi.fn();
const eqSpy = vi.fn();
let falharUpdate = false;

const DIVERGENCIA = {
  id: 'div-1',
  descricao: 'Saldo do extrato difere',
  valor_divergencia: 120.5,
  resolvida: false,
  resolvida_por: null,
  resolvida_em: null,
  recomendacao: 'Conferir lancamento',
  created_at: '2026-12-01T10:00:00Z',
  conta_bancaria_id: null,
  transacao_id: null,
  empresa_id: 'emp-1',
};

vi.mock('@/integrations/supabase/client', () => {
  const from = (tabela: string) => {
    if (tabela === 'divergencias_conciliacao') {
      return {
        select: () => ({
          order: () => Promise.resolve({ data: [DIVERGENCIA], error: null }),
        }),
        update: (valores: unknown) => {
          updateSpy(valores);
          return {
            eq: (coluna: string, valor: unknown) => {
              eqSpy(coluna, valor);
              return Promise.resolve({
                error: falharUpdate ? { message: 'boom' } : null,
              });
            },
          };
        },
      };
    }
    return {
      select: () => ({
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: { empresa_id: 'emp-1' } }) }),
        order: () => ({
          limit: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'emp-1' } }) }),
        }),
      }),
    };
  };
  return {
    supabase: {
      from,
      rpc: (nome: string, args: unknown) => {
        rpcSpy(nome, args);
        return Promise.resolve({ error: null });
      },
      auth: {
        getUser: () => Promise.resolve({ data: { user: { id: 'user-9', email: 'a@b.com' } } }),
      },
    },
  };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useDivergenciasConciliacao } from '../useDivergenciasConciliacao';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('useDivergenciasConciliacao grava a decisao', () => {
  beforeEach(() => {
    updateSpy.mockClear();
    rpcSpy.mockClear();
    eqSpy.mockClear();
  });

  it('marca resolvida com quem resolveu e quando, no schema real', async () => {
    const { result } = renderHook(() => useDivergenciasConciliacao(), { wrapper });
    await waitFor(() => expect(result.current.divergencias.length).toBe(1));

    await act(async () => {
      await result.current.resolverDivergencia.mutateAsync({
        id: 'div-1',
        decisao: 'aceito',
        justificativa: '  diferenca de tarifa  ',
      });
    });

    const valores = updateSpy.mock.calls[0][0] as Record<string, unknown>;
    expect(valores.resolvida).toBe(true);
    expect(valores.resolvida_por).toBe('user-9');
    expect(typeof valores.resolvida_em).toBe('string');
    expect(valores).not.toHaveProperty('status');
    expect(eqSpy).toHaveBeenCalledWith('id', 'div-1');
  });

  it('grava decisao e justificativa na trilha, pela funcao que o banco aceita', async () => {
    const { result } = renderHook(() => useDivergenciasConciliacao(), { wrapper });
    await waitFor(() => expect(result.current.divergencias.length).toBe(1));

    await act(async () => {
      await result.current.resolverDivergencia.mutateAsync({
        id: 'div-1',
        decisao: 'corrigido',
        justificativa: '  diferenca de tarifa  ',
      });
    });

    const [nome, args] = rpcSpy.mock.calls[0] as [string, Record<string, unknown>];
    expect(nome).toBe('registrar_auditoria_config');
    expect(args._empresa_id).toBe('emp-1');
    const detalhes = args._detalhes as Record<string, unknown>;
    expect(detalhes.entidade_tipo).toBe('divergencias_conciliacao');
    expect(detalhes.entidade_id).toBe('div-1');
    expect(detalhes.user_email).toBe('a@b.com');
    expect(detalhes.novo).toMatchObject({
      resolvida: true,
      decisao: 'corrigido',
      justificativa: 'diferenca de tarifa',
    });
    expect(detalhes.anterior).toEqual({ resolvida: false });
  });

  it('nao grava auditoria quando a atualizacao da divergencia falha', async () => {
    falharUpdate = true;
    try {
      const { result } = renderHook(() => useDivergenciasConciliacao(), { wrapper });
      await waitFor(() => expect(result.current.divergencias.length).toBe(1));

      await act(async () => {
        await expect(
          result.current.resolverDivergencia.mutateAsync({ id: 'div-1', decisao: 'aceito' })
        ).rejects.toBeTruthy();
      });

      expect(rpcSpy).not.toHaveBeenCalled();
    } finally {
      falharUpdate = false;
    }
  });
});
