/**
 * Etapa 095 (ACH-RN-01) — a tela não passava a empresa para a RPC
 * `processar_regua_cobranca`; com `p_empresa_id` nulo a função levanta 42501 e
 * "Simular 24h" / "Rodar Régua" erravam sempre.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: mockRpc },
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { useProcessarRegua } from '../useReguaCobranca';

let queryClient: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  mockRpc.mockResolvedValue({ data: { total_enfileirados: 7 }, error: null });
});

describe('useProcessarRegua', () => {
  it('envia p_empresa_id da empresa selecionada na simulação', async () => {
    const { result } = renderHook(() => useProcessarRegua(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ empresaId: 'emp-1', simulate: true });
    });
    expect(mockRpc).toHaveBeenCalledWith('processar_regua_cobranca', {
      p_empresa_id: 'emp-1',
      p_simulate: true,
    });
  });

  it('envia p_empresa_id também no modo produção', async () => {
    const { result } = renderHook(() => useProcessarRegua(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ empresaId: 'emp-1', simulate: false });
    });
    expect(mockRpc).toHaveBeenCalledWith('processar_regua_cobranca', {
      p_empresa_id: 'emp-1',
      p_simulate: false,
    });
  });

  it('sem empresa selecionada não chama a RPC', async () => {
    const { result } = renderHook(() => useProcessarRegua(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ empresaId: '', simulate: true }).catch(() => undefined);
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
