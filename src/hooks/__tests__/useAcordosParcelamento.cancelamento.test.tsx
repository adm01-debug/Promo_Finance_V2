/**
 * Cancelar o acordo devolve o título para a cobrança. Se o banco recusa essa volta, a
 * tela dizia "Acordo cancelado" e a conta ficava em acordo, sem ninguém cobrar.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';

const { mockFrom, toast } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom, rpc: vi.fn() } }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useAcordosParcelamento } from '../useAcordosParcelamento';
import {
  criarQueryClient,
  criarWrapper,
  montaClienteCom,
  type Resultado,
} from './useAcordosParcelamento.harness';

let queryClient: QueryClient;
const wrapper = criarWrapper(() => queryClient);
const RECUSA = { data: null, error: { code: '42501', message: 'transicao recusada' } };

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = criarQueryClient();
});

async function cancelaCom(contasReceber: Resultado[], ids: string[] = ['c1', 'c2']) {
  montaClienteCom(mockFrom, {
    acordos_parcelamento: [
      { data: [], error: null },
      { data: [{ id: 'ac-1', contas_receber_ids: ids }], error: null },
      { data: [], error: null },
    ],
    parcelas_acordo: [{ data: [], error: null }],
    contas_receber: contasReceber,
  });
  const invalida = vi.spyOn(queryClient, 'invalidateQueries');
  const { result } = renderHook(() => useAcordosParcelamento(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  act(() => result.current.cancelarAcordo('ac-1'));
  await waitFor(() =>
    expect(toast.success.mock.calls.length + toast.warning.mock.calls.length).toBe(1)
  );
  return invalida;
}

describe('cancelar acordo', () => {
  it('título voltou: confirma e atualiza a lista de contas', async () => {
    const invalida = await cancelaCom([
      { data: null, error: null },
      { data: [], error: null },
    ]);
    expect(toast.success).toHaveBeenCalledWith('Acordo cancelado');
    expect(invalida).toHaveBeenCalledWith({ queryKey: ['contas-receber'] });
  });

  it('banco recusou a volta: avisa quantas contas ficaram presas', async () => {
    await cancelaCom([RECUSA, { data: [{ id: 'c1' }], error: null }]);
    expect(toast.warning.mock.calls[0][1].description).toContain('1 conta segue');
  });

  it('nem a conferência respondeu: não afirma que deu certo', async () => {
    await cancelaCom([RECUSA, RECUSA]);
    expect(toast.warning.mock.calls[0][1].description).toContain('2 contas seguem');
  });

  it('acordo sem conta vinculada: só confirma', async () => {
    await cancelaCom([], []);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });
});
