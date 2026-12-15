import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClientProvider, useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/**
 * E-054 — `MutationCache.onError` global.
 * Mutação rejeitada sem `onError` próprio exibe toast; com `onError` próprio
 * (ou `meta.silenciarErroGlobal`) o global não duplica a mensagem.
 */

const { toast, rpc, from, invoke, warn } = vi.hoisted(() => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
  rpc: vi.fn(),
  from: vi.fn(),
  invoke: vi.fn(),
  warn: vi.fn(),
}));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc, from, functions: { invoke } },
}));
vi.mock('@/lib/logger', () => ({
  logger: { warn, error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const { queryClient } = await import('@/lib/queryClient');
const { useLogAudit } = await import('@/hooks/useAuditLog');
const { useDesativarOrganizacao } = await import('@/hooks/useOrganizacoes');
const { useResolverRejeicaoOverlay } = await import('@/hooks/useOverlayRejeicoesAuditoria');

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient.clear();
});

async function rodar(opcoes: Parameters<typeof useMutation>[0]) {
  const { result } = renderHook(() => useMutation(opcoes), { wrapper });
  act(() => result.current.mutate(undefined as never));
  await waitFor(() => expect(result.current.isError).toBe(true));
}

describe('E-054 — erro global de mutação', () => {
  it('mutação rejeitada sem onError local exibe toast com a mensagem', async () => {
    await rodar({
      mutationFn: async () => {
        throw { message: 'new row violates row-level security policy', code: '42501' };
      },
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Não foi possível concluir a operação', {
      description: 'new row violates row-level security policy',
    });
  });

  it('com onError local, o global não duplica o toast', async () => {
    const local = vi.fn();
    await rodar({
      mutationFn: async () => {
        throw new Error('falhou');
      },
      onError: local,
    });
    expect(local).toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('meta.silenciarErroGlobal desliga o toast global', async () => {
    await rodar({
      mutationFn: async () => {
        throw new Error('falhou');
      },
      meta: { silenciarErroGlobal: true },
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('useLogAudit (best-effort): falha não vira toast, só logger.warn; sucesso invalida a auditoria', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } });
    const { result } = renderHook(() => useLogAudit(), { wrapper });
    await act(async () => {
      await result.current
        .mutateAsync({ action: 'UPDATE', tableName: 't', recordId: '1' } as never)
        .catch(() => undefined);
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();

    queryClient.setQueryData(['audit-logs', 'x'], []);
    queryClient.setQueryData(['trilha-auditoria', 'sistema'], []);
    rpc.mockResolvedValueOnce({ data: 'ok', error: null });
    await act(async () => {
      await result.current.mutateAsync({
        action: 'UPDATE',
        tableName: 't',
        recordId: '1',
      } as never);
    });
    expect(queryClient.getQueryState(['audit-logs', 'x'])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['trilha-auditoria', 'sistema'])?.isInvalidated).toBe(true);
  });

  it('mutate(vars, { onError }) da tela: sai um único toast, o da tela', async () => {
    from.mockReturnValue({
      delete: () => ({ eq: async () => ({ error: { message: 'violates foreign key' } }) }),
    });
    const { result } = renderHook(() => useDesativarOrganizacao(), { wrapper });
    act(() => result.current.mutate('org-1', { onError: () => toast.error('Erro da tela') }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith('Erro da tela');
  });

  it('mutateAsync com catch da tela: sai um único toast, o da tela', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'forbidden' } });
    const { result } = renderHook(() => useResolverRejeicaoOverlay(), { wrapper });
    await act(async () => {
      try {
        await result.current.mutateAsync({ id: 'r1', resolvido: true });
      } catch {
        toast.error('Erro da tela');
      }
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Erro da tela');
  });
});
