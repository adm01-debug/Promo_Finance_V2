/**
 * N-077 - toasts de pagamento e aprovação aceitam link para o registro e o
 * clique navega pela camada de notificação (guarda de não-salvos).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  navigateFromNotify: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: mocks.success } }));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('@/lib/notify', () => ({ navigateFromNotify: mocks.navigateFromNotify }));

import { toastApprovalSuccess, toastPaymentSuccess } from '../toast-confetti';

beforeEach(() => vi.clearAllMocks());

type Opts = { action?: { label: string; onClick: () => void } };

describe('toasts com link (N-077)', () => {
  it('pagamento: "Ver conta" navega para a linha destacada', () => {
    toastPaymentSuccess('R$ 10,00', { label: 'Ver conta', to: '/contas-pagar?highlight=cp-1' });
    const opts = mocks.success.mock.calls[0][1] as Opts;
    expect(opts.action?.label).toBe('Ver conta');
    opts.action?.onClick();
    expect(mocks.navigateFromNotify).toHaveBeenCalledWith('/contas-pagar?highlight=cp-1');
  });

  it('aprovação: link opcional; sem link não há botão', () => {
    toastApprovalSuccess('ok');
    expect((mocks.success.mock.calls[0][1] as Opts).action).toBeUndefined();

    toastApprovalSuccess('ok', { label: 'Ver conta', to: '/contas-pagar?highlight=cp-2' });
    (mocks.success.mock.calls[1][1] as Opts).action?.onClick();
    expect(mocks.navigateFromNotify).toHaveBeenCalledWith('/contas-pagar?highlight=cp-2');
  });
});
