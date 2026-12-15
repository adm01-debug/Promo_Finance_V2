import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invokeEdge: vi.fn(), warn: vi.fn() }));

vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mocks.invokeEdge }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mocks.warn } }));

import { registrarSessaoMfa } from '../mfa-sessoes';

beforeEach(() => vi.clearAllMocks());

describe('registrarSessaoMfa', () => {
  it('envia o fator verificado para a Edge Function, sem derrubar a sessão em 401', async () => {
    mocks.invokeEdge.mockResolvedValue({ sessao: { id: 's1' } });
    await expect(registrarSessaoMfa('f-1')).resolves.toBe(true);
    expect(mocks.invokeEdge).toHaveBeenCalledWith(
      'mfa-sessoes',
      { acao: 'registrar', factor_id: 'f-1' },
      { silent: true, signOutOn401: false }
    );
  });

  it('falha do registro nunca propaga: o MFA já foi validado pelo Auth', async () => {
    mocks.invokeEdge.mockRejectedValue(new Error('500'));
    await expect(registrarSessaoMfa('f-1')).resolves.toBe(false);
    expect(mocks.warn).toHaveBeenCalled();
  });
});
