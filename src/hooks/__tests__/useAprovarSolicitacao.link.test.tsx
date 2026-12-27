/**
 * N-077 - aprovação confirmada: o toast ganha "Ver conta" com a conta a
 * pagar da solicitação aprovada (lida do cache de pendentes).
 */
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  toastApprovalSuccess: vi.fn(),
  ok: vi.fn(),
  resposta: { ok: true } as Record<string, unknown>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn(() => Promise.resolve({ data: mocks.resposta, error: null })) },
}));
vi.mock('@/lib/notify', () => ({ notify: { ok: mocks.ok, err: vi.fn() } }));
vi.mock('@/lib/toast-confetti', () => ({ toastApprovalSuccess: mocks.toastApprovalSuccess }));

import { useAprovarSolicitacao } from '../useAprovacoes';

describe('useAprovarSolicitacao — link no toast (N-077)', () => {
  it('aponta "Ver conta" para a conta a pagar aprovada', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(['solicitacoes-pendentes'], [{ id: 's1', conta_pagar_id: 'cp-9' }]);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAprovarSolicitacao(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('s1');
    });

    expect(mocks.toastApprovalSuccess).toHaveBeenCalledWith(expect.any(String), {
      label: 'Ver conta',
      to: '/contas-pagar?highlight=cp-9',
    });
  });

  it('primeira de duas assinaturas: não diz que o pagamento foi liberado', async () => {
    mocks.toastApprovalSuccess.mockClear();
    mocks.resposta = { status: 'pendente', assinaturas: 1, quorum: 2 };
    const qc = new QueryClient();
    const { result } = renderHook(() => useAprovarSolicitacao(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await result.current.mutateAsync('s1');
    });
    expect(mocks.toastApprovalSuccess).not.toHaveBeenCalled();
    expect(mocks.ok).toHaveBeenCalledWith('Assinatura registrada', expect.anything());
  });
});
