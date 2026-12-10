/**
 * E-012 — IP/geo da sessão vêm do servidor (edge validate-ip-geo), nunca de
 * ipapi.co / api.ipify.org chamados pelo navegador.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  rpc: vi.fn(),
  auth: { user: { id: 'u1' } },
  inserts: [] as Array<{ tabela: string; payload: Record<string, unknown> }>,
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (tabela: string) => {
    const b: Record<string, unknown> = {};
    Object.assign(b, {
      select: () => b,
      eq: () => b,
      is: () => b,
      order: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      single: () => Promise.resolve({ data: { id: 'sessao-1' }, error: null }),
      insert: (payload: Record<string, unknown>) => {
        mocks.inserts.push({ tabela, payload });
        return Object.assign(Promise.resolve({ error: null }), b);
      },
    });
    return b;
  };
  return {
    supabase: {
      from: (t: string) => builder(t),
      functions: { invoke: mocks.invoke },
      rpc: mocks.rpc,
    },
  };
});

import { useAuthValidation } from '../useAuthValidation';
import { useSessions } from '../useSessions';

const fetchSpy = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mocks.inserts = [];
  fetchSpy.mockReset();
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({ data: [{ bloqueado: false }], error: null });
  vi.stubGlobal('fetch', fetchSpy);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('E-012: IP/geo só no servidor', () => {
  it('login: nenhum fetch a terceiros; IP/país vêm da validate-ip-geo', async () => {
    mocks.invoke.mockResolvedValue({
      data: { allowed: true, ip: '200.1.2.3', country: 'BR' },
      error: null,
    });
    const { result } = renderHook(() => useAuthValidation());

    let validacao: { allowed: boolean } | undefined;
    await act(async () => {
      validacao = await result.current.validateIp();
      await result.current.logLoginAttempt('a@b.c', true);
    });

    expect(validacao?.allowed).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.invoke).toHaveBeenCalledWith('validate-ip-geo', { body: {} });
    expect(result.current.geoData).toEqual({ ip: '200.1.2.3', country: 'BR' });
    // O histórico não é escrito pelo navegador; o IP do servidor vai para o RPC.
    expect(mocks.rpc).toHaveBeenCalledWith('r2top5_limpa_tentativas', { p_email: 'a@b.c' });
    expect(mocks.inserts.find((i) => i.tabela === 'login_attempts')).toBeUndefined();
  });

  it('país bloqueado pelo admin (geo_blocks) nega o login com motivo próprio', async () => {
    mocks.invoke.mockResolvedValue({
      data: { allowed: false, reason: 'country_blocked', ip: '5.6.7.8', country: 'KP' },
      error: null,
    });
    const { result } = renderHook(() => useAuthValidation());

    let validacao: { allowed: boolean; reason?: string } | undefined;
    await act(async () => {
      validacao = await result.current.validateIp();
    });

    expect(validacao).toEqual({ allowed: false, reason: 'Acesso não permitido do país: KP' });
    expect(result.current.geoBlocked).toBe(true);
    expect(result.current.obterOrigemLogin()).toEqual({ ip: '5.6.7.8', country: 'KP' });
  });

  it('sessão: linha nasce sem IP e a edge grava o IP do proxy', async () => {
    mocks.invoke.mockResolvedValue({ data: { recorded: true, ip: '200.1.2.3' }, error: null });
    const { result } = renderHook(() => useSessions());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createSession();
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    const sessao = mocks.inserts.find((i) => i.tabela === 'user_sessions');
    expect(sessao?.payload.ip_address).toBeNull();
    expect(mocks.invoke).toHaveBeenCalledWith('validate-ip-geo', {
      body: { session_id: 'sessao-1' },
    });
  });

  it('CSP connect-src sem ipapi.co e api.ipify.org', () => {
    const vercel = readFileSync(resolve(__dirname, '../../../vercel.json'), 'utf8');
    expect(vercel).toContain('connect-src');
    expect(vercel).not.toMatch(/ipapi\.co|api\.ipify\.org/);
  });
});
