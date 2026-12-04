/**
 * Etapa 095 (ACH-RN-01) — a tela não passava a empresa para a RPC
 * `processar_regua_cobranca`; com `p_empresa_id` nulo a função levanta 42501 e
 * "Simular 24h" / "Rodar Régua" erravam sempre.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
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

  it('modo produção recusado pelo banco (0A000) informa onde a régua roda, sem "Erro"', async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: '0A000',
        message:
          'Execução manual da régua não disponível: a régua roda pelo agendamento diário (cron executar-regua-cobranca-diaria).',
      },
    });
    const { result } = renderHook(() => useProcessarRegua(), { wrapper });
    await act(async () => {
      await result.current
        .mutateAsync({ empresaId: 'emp-1', simulate: false })
        .catch(() => undefined);
    });
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(String(vi.mocked(toast.info).mock.calls[0][0])).toContain('agendamento diário');
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
