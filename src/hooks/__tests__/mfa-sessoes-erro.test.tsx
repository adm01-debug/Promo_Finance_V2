/**
 * E-056 — falha de leitura em tela de segurança não pode virar estado
 * tranquilizador. Antes, `useMFA` deixava `isEnabled` em `false` (a tela dizia
 * "2FA inativo" para quem tinha 2FA ativo) e `useSessions` deixava a lista
 * vazia ("nenhuma sessão ativa" para quem tinha outros logins abertos).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  listFactors: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { mfa: { listFactors: mocks.listFactors } }, from: mocks.from },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useMFA } from '../useMFA';
import { useSessions } from '../useSessions';

/** Encadeamento do PostgREST que o useSessions usa, terminando no resultado. */
function chainSessoes(resultado: { data: unknown; error: unknown }) {
  const alvo: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) alvo[m] = () => alvo;
  alvo.then = (r: (v: unknown) => unknown) => Promise.resolve(resultado).then(r);
  return alvo;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useMFA — leitura dos fatores (E-056)', () => {
  it('erro do servidor não vira "2FA inativo": expõe o erro', async () => {
    mocks.listFactors.mockResolvedValue({ data: null, error: { message: 'rede' } });
    const { result } = renderHook(() => useMFA());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    // `isEnabled` segue `false` — o que muda é a tela ter como saber que esse
    // `false` não é confiável, em vez de anunciar "2FA inativo".
    expect(result.current.isEnabled).toBe(false);
    expect(result.current.erro).toMatch(/verificar o segundo fator/);
  });

  it('exceção também expõe o erro, em vez de falhar calada', async () => {
    mocks.listFactors.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useMFA());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.erro).toBeTruthy();
  });

  it('sucesso limpa o erro e reflete o fator verificado', async () => {
    mocks.listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1', status: 'verified', factor_type: 'totp' }] },
      error: null,
    });
    const { result } = renderHook(() => useMFA());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.erro).toBeNull();
    expect(result.current.isEnabled).toBe(true);
  });
});

describe('useSessions — leitura das sessões (E-056)', () => {
  it('erro do servidor não vira "nenhuma sessão ativa": expõe o erro', async () => {
    mocks.from.mockReturnValue(chainSessoes({ data: null, error: { message: 'rls' } }));
    const { result } = renderHook(() => useSessions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.erro).toBeTruthy();
    expect(result.current.sessions).toEqual([]);
  });

  it('exceção também expõe o erro', async () => {
    mocks.from.mockImplementation(() => {
      throw new Error('boom');
    });
    const { result } = renderHook(() => useSessions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.erro).toBeTruthy();
  });

  it('sucesso limpa o erro e devolve as sessões', async () => {
    mocks.from.mockReturnValue(
      chainSessoes({ data: [{ id: 's1', user_id: 'u1', revoked: false }], error: null })
    );
    const { result } = renderHook(() => useSessions());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.erro).toBeNull();
    expect(result.current.sessions).toHaveLength(1);
  });
});
