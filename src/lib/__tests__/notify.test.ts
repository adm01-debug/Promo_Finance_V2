/**
 * N-076/N-077 - camada única de notificação: duração por severidade e ação
 * que navega até o registro passando pela guarda de não-salvos.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
  guard: vi.fn((proceed: () => void) => proceed()),
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/lib/unsaved-guard', () => ({ navigateWithUnsavedGuard: mocks.guard }));

import { NOTIFY_DURATION, notify, registerNotifyNavigate } from '../notify';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockImplementation((proceed: () => void) => proceed());
});

describe('notify (N-076)', () => {
  it('duração vem da severidade: ok 4s, warn 6s, erro persistente', () => {
    notify.ok('Salvo');
    notify.warn('Atenção');
    notify.err('Falhou', { description: 'detalhe' });
    notify.info('Info');

    expect(mocks.toast.success).toHaveBeenCalledWith(
      'Salvo',
      expect.objectContaining({ duration: 4000 })
    );
    expect(mocks.toast.warning).toHaveBeenCalledWith(
      'Atenção',
      expect.objectContaining({ duration: 6000 })
    );
    expect(mocks.toast.error).toHaveBeenCalledWith(
      'Falhou',
      expect.objectContaining({ duration: Infinity, description: 'detalhe' })
    );
    expect(mocks.toast.info).toHaveBeenCalledWith(
      'Info',
      expect.objectContaining({ duration: NOTIFY_DURATION.info })
    );
  });
});

describe('notify com ação (N-077)', () => {
  it('action { label, to } navega pelo navigate registrado, via guarda de não-salvos', () => {
    const navigate = vi.fn();
    const off = registerNotifyNavigate(navigate);
    notify.ok('Pagamento registrado', {
      action: { label: 'Ver conta', to: '/contas-pagar?highlight=cp-1' },
    });
    const opts = mocks.toast.success.mock.calls[0][1] as {
      action: { label: string; onClick: () => void };
    };
    expect(opts.action.label).toBe('Ver conta');
    expect(navigate).not.toHaveBeenCalled();

    opts.action.onClick();
    expect(mocks.guard).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/contas-pagar?highlight=cp-1');
    off();
  });

  it('guarda recusando (trabalho não salvo) não navega', () => {
    const navigate = vi.fn();
    const off = registerNotifyNavigate(navigate);
    mocks.guard.mockImplementation(() => {});
    notify.ok('x', { action: { label: 'Ver', to: '/a' } });
    (mocks.toast.success.mock.calls[0][1] as { action: { onClick: () => void } }).action.onClick();
    expect(navigate).not.toHaveBeenCalled();
    off();
  });
});
