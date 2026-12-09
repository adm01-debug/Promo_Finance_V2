/**
 * Cada verificação TOTP concluída (ativação do fator ou código no login) é
 * registrada em `mfa_sessions` pela Edge Function `mfa-sessoes`. Código errado
 * não registra nada.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listFactors: vi.fn(),
  challenge: vi.fn(),
  verify: vi.fn(),
  enroll: vi.fn(),
  registrar: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      mfa: {
        listFactors: mocks.listFactors,
        challenge: mocks.challenge,
        verify: mocks.verify,
        enroll: mocks.enroll,
      },
    },
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/lib/mfa-sessoes', () => ({ registrarSessaoMfa: mocks.registrar }));

import { useMFA } from '../useMFA';

const FATOR = {
  id: 'f-1',
  factor_type: 'totp',
  status: 'verified',
  friendly_name: 'App',
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listFactors.mockResolvedValue({ data: { totp: [FATOR] }, error: null });
  mocks.challenge.mockResolvedValue({ data: { id: 'ch-1' }, error: null });
  mocks.registrar.mockResolvedValue(true);
});

describe('useMFA registra a sessão MFA após verificar', () => {
  it('verifyCode (login): registra o fator verificado', async () => {
    mocks.verify.mockResolvedValue({ error: null });
    const { result } = renderHook(() => useMFA());
    await waitFor(() => expect(result.current.isEnabled).toBe(true));

    await act(async () => {
      await result.current.verifyCode('123456');
    });
    expect(mocks.verify).toHaveBeenCalledWith({
      factorId: 'f-1',
      challengeId: 'ch-1',
      code: '123456',
    });
    expect(mocks.registrar).toHaveBeenCalledWith('f-1');
  });

  it('verifyCode com código inválido não registra nada', async () => {
    mocks.verify.mockResolvedValue({ error: new Error('invalid') });
    const { result } = renderHook(() => useMFA());
    await waitFor(() => expect(result.current.isEnabled).toBe(true));

    await act(async () => {
      await expect(result.current.verifyCode('000000')).rejects.toThrow('invalid');
    });
    expect(mocks.registrar).not.toHaveBeenCalled();
  });

  it('verifyEnrollment (ativação do 2FA): registra o fator recém-ativado', async () => {
    mocks.verify.mockResolvedValue({ error: null });
    mocks.enroll.mockResolvedValue({
      data: { id: 'f-novo', totp: { qr_code: 'qr', secret: 's' } },
      error: null,
    });
    const { result } = renderHook(() => useMFA());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.startEnrollment('Meu app');
    });
    await act(async () => {
      await result.current.verifyEnrollment('654321');
    });
    expect(mocks.registrar).toHaveBeenCalledWith('f-novo');
  });
});
