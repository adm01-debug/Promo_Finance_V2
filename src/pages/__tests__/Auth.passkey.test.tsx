import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  invokeEdge: vi.fn(),
  verifyOtp: vi.fn(),
  validateIp: vi.fn(),
  checkBlockedIp: vi.fn(),
  logLoginAttempt: vi.fn(),
  checkDevice: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mocks.invokeEdge }));
vi.mock('@/hooks/useDeviceDetection', () => ({
  useDeviceDetection: () => ({ checkDevice: mocks.checkDevice }),
}));
vi.mock('@/hooks/useAuthValidation', () => ({
  useAuthValidation: () => ({
    geoData: { ip: null, country: null },
    ipBlocked: false,
    geoBlocked: false,
    validateIp: mocks.validateIp,
    validateGeo: vi.fn(),
    checkBlockedIp: mocks.checkBlockedIp,
    logLoginAttempt: mocks.logLoginAttempt,
    obterOrigemLogin: () => ({ ip: '1.2.3.4', country: 'BR' }),
    resetBlocks: vi.fn(),
  }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      verifyOtp: mocks.verifyOtp,
    },
  },
}));

import { useAuthPage } from '../Auth.hooks';

const bytes = (n: number) => new Uint8Array([n]).buffer;
const credentialsGet = vi.fn();
const temBiometria = vi.fn();

const abrir = () =>
  renderHook(() => useAuthPage(), {
    wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>,
  });

beforeEach(() => {
  vi.clearAllMocks();
  temBiometria.mockResolvedValue(true);
  vi.stubGlobal(
    'PublicKeyCredential',
    Object.assign(function PublicKeyCredential() {}, {
      isUserVerifyingPlatformAuthenticatorAvailable: temBiometria,
    })
  );
  Object.defineProperty(navigator, 'credentials', {
    configurable: true,
    value: { get: credentialsGet },
  });
  credentialsGet.mockResolvedValue({
    id: 'cred-1',
    rawId: bytes(1),
    getClientExtensionResults: () => ({}),
    response: {
      clientDataJSON: bytes(2),
      authenticatorData: bytes(3),
      signature: bytes(4),
      userHandle: null,
    },
  });
  mocks.validateIp.mockResolvedValue({ allowed: true });
  mocks.checkBlockedIp.mockResolvedValue(false);
  mocks.invokeEdge.mockImplementation((_fn: string, corpo: { acao: string }) =>
    Promise.resolve(
      corpo.acao === 'opcoes' ? { opcoes: { challenge: 'AQ' } } : { token_hash: 'hash-1' }
    )
  );
  mocks.verifyOtp.mockResolvedValue({
    data: { user: { id: 'u-1', email: 'pessoa@teste.com' } },
    error: null,
  });
});

describe('Entrar com passkey', () => {
  it('abre a sessão com o token do servidor, sem pedir e-mail', async () => {
    const { result } = abrir();
    await waitFor(() => expect(result.current.biometricAvailable).toBe(true));
    expect(result.current.email).toBe('');

    await act(() => result.current.handleBiometricLogin());

    expect(mocks.invokeEdge.mock.calls.map(([fn, c]) => [fn, c.acao])).toEqual([
      ['webauthn-login', 'opcoes'],
      ['webauthn-login', 'verificar'],
    ]);
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash-1', type: 'magiclink' });
    expect(mocks.logLoginAttempt).toHaveBeenCalledWith('pessoa@teste.com', true);
    expect(mocks.checkDevice).toHaveBeenCalledWith('u-1', { ip: '1.2.3.4', country: 'BR' });
    expect(mocks.toast.success).toHaveBeenCalled();
    expect(result.current.webAuthnLoading).toBe(false);
  });

  it('IP bloqueado não chega a pedir a passkey', async () => {
    mocks.checkBlockedIp.mockResolvedValue(true);
    const { result } = abrir();
    await act(() => result.current.handleBiometricLogin());
    expect(mocks.invokeEdge).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalled();
  });

  it('recusa do servidor mostra o erro e não abre sessão', async () => {
    mocks.invokeEdge.mockRejectedValue(new Error('Não foi possível entrar com esta passkey.'));
    const { result } = abrir();
    await act(() => result.current.handleBiometricLogin());
    expect(mocks.toast.error).toHaveBeenCalledWith('Não foi possível entrar com esta passkey.');
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it('aparelho sem biometria não oferece o botão', async () => {
    temBiometria.mockResolvedValue(false);
    const { result } = abrir();
    await waitFor(() => expect(temBiometria).toHaveBeenCalled());
    expect(result.current.biometricAvailable).toBe(false);
  });
});
