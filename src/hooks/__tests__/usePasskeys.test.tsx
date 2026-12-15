import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  invokeEdge: vi.fn(),
  auth: { user: { id: 'u-1' } },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mocks.invokeEdge }));

import { usePasskeys } from '../usePasskeys';

const PASSKEY = {
  id: 'p-1',
  credential_id: 'cred-1',
  friendly_name: 'iPhone',
  device_type: 'multiDevice',
  backed_up: true,
  transports: ['internal'],
  counter: 3,
  created_at: '2026-12-01T10:00:00Z',
  last_used_at: null,
};

/** Cadeia do PostgREST: registra as chamadas e resolve com `resultado` ao ser aguardada. */
function cadeia(resultado: { data: unknown; error: unknown }, chamadas: string[][]) {
  const c: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'update', 'delete']) {
    c[m] = vi.fn((...args: unknown[]) => {
      chamadas.push([m, ...args.map(String)]);
      return c;
    });
  }
  c.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) =>
    Promise.resolve(resultado).then(ok, erro);
  return c;
}

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const credenciaisOriginais = Object.getOwnPropertyDescriptor(navigator, 'credentials');
const publicKeyCredentialOriginal = window.PublicKeyCredential;

function instalarWebAuthn(create: ReturnType<typeof vi.fn>, get = vi.fn()) {
  Object.defineProperty(navigator, 'credentials', {
    configurable: true,
    value: { create, get },
  });
  Object.defineProperty(window, 'PublicKeyCredential', {
    configurable: true,
    value: function () {},
  });
}

function credencialFalsa(resposta: Record<string, ArrayBuffer | (() => string[]) | null>) {
  const buf = (...n: number[]) => new Uint8Array(n).buffer;
  return {
    id: 'cred-1',
    rawId: buf(1),
    type: 'public-key',
    authenticatorAttachment: 'platform',
    getClientExtensionResults: () => ({}),
    response: { clientDataJSON: buf(2), ...resposta },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth = { user: { id: 'u-1' } };
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  if (credenciaisOriginais) Object.defineProperty(navigator, 'credentials', credenciaisOriginais);
  else Reflect.deleteProperty(navigator, 'credentials');
  Object.defineProperty(window, 'PublicKeyCredential', {
    configurable: true,
    value: publicKeyCredentialOriginal,
  });
});

describe('usePasskeys: leitura', () => {
  it('lista só as passkeys do próprio usuário, da mais nova para a mais antiga', async () => {
    const chamadas: string[][] = [];
    mocks.from.mockImplementation(() => cadeia({ data: [PASSKEY], error: null }, chamadas));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await waitFor(() => expect(result.current.lista.isSuccess).toBe(true));
    expect(mocks.from).toHaveBeenCalledWith('user_passkeys');
    expect(result.current.lista.data).toEqual([PASSKEY]);
    expect(chamadas).toContainEqual(['eq', 'user_id', 'u-1']);
    expect(chamadas).toContainEqual(['order', 'created_at', '[object Object]']);
  });

  it('erro de leitura vira erro da consulta, não lista vazia', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: null, error: new Error('rls') }, []));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await waitFor(() => expect(result.current.lista.isError).toBe(true));
    expect(result.current.lista.data).toBeUndefined();
  });

  it('sem usuário logado não consulta o banco', () => {
    mocks.auth = { user: undefined } as unknown as typeof mocks.auth;
    renderHook(() => usePasskeys(), { wrapper });
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe('usePasskeys: renomear e remover', () => {
  it('renomeia só a coluna friendly_name da linha do usuário, com o nome normalizado', async () => {
    const chamadas: string[][] = [];
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, chamadas));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await waitFor(() => expect(result.current.lista.isSuccess).toBe(true));
    chamadas.length = 0;

    await act(async () => {
      await result.current.renomear.mutateAsync({ id: 'p-1', nome: '  Notebook   Dell ' });
    });
    expect(chamadas).toContainEqual(['update', '[object Object]']);
    expect(chamadas).toContainEqual(['eq', 'id', 'p-1']);
    expect(chamadas).toContainEqual(['eq', 'user_id', 'u-1']);
  });

  it('nome inválido não chega ao banco', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, []));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await waitFor(() => expect(result.current.lista.isSuccess).toBe(true));
    mocks.from.mockClear();
    await act(async () => {
      await expect(result.current.renomear.mutateAsync({ id: 'p-1', nome: '   ' })).rejects.toThrow(
        /Informe um nome/
      );
    });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('remove a passkey pelo id restrito ao usuário', async () => {
    const chamadas: string[][] = [];
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, chamadas));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await waitFor(() => expect(result.current.lista.isSuccess).toBe(true));
    chamadas.length = 0;
    await act(async () => {
      await result.current.remover.mutateAsync('p-1');
    });
    expect(chamadas.map((c) => c[0])).toContain('delete');
    expect(chamadas).toContainEqual(['eq', 'id', 'p-1']);
    expect(chamadas).toContainEqual(['eq', 'user_id', 'u-1']);
  });

  it('falha do banco ao remover propaga o erro', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: new Error('negado') }, []));
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await act(async () => {
      await expect(result.current.remover.mutateAsync('p-1')).rejects.toThrow('negado');
    });
  });
});

describe('usePasskeys: cadastrar e testar passam pelo servidor', () => {
  const opcoesCriacao = {
    challenge: 'AQID',
    rp: { name: 'Promo Finance', id: 'localhost' },
    user: { id: 'CQ', name: 'a@b.c', displayName: 'a@b.c' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  };

  it('pede o desafio, aciona o navegador e envia a atestação para verificar', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, []));
    const create = vi.fn().mockResolvedValue(
      credencialFalsa({
        attestationObject: new Uint8Array([3]).buffer,
        getTransports: () => ['internal'],
      })
    );
    instalarWebAuthn(create);
    mocks.invokeEdge
      .mockResolvedValueOnce({ opcoes: opcoesCriacao })
      .mockResolvedValueOnce({ passkey: { id: 'p-9', friendly_name: 'Notebook' } });

    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await act(async () => {
      await result.current.cadastrar.mutateAsync('  Notebook ');
    });

    expect(mocks.invokeEdge).toHaveBeenNthCalledWith(1, 'webauthn-registro', { acao: 'opcoes' });
    expect(create).toHaveBeenCalledTimes(1);
    const segunda = mocks.invokeEdge.mock.calls[1];
    expect(segunda[0]).toBe('webauthn-registro');
    expect(segunda[1]).toMatchObject({ acao: 'verificar', nome: 'Notebook' });
    expect(segunda[1].resposta.response).toHaveProperty('attestationObject');
    expect(segunda[1].resposta.response.transports).toEqual(['internal']);
  });

  it('cancelamento no navegador não chega a verificar nada no servidor', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, []));
    const create = vi.fn().mockRejectedValue(new DOMException('cancelado', 'NotAllowedError'));
    instalarWebAuthn(create);
    mocks.invokeEdge.mockResolvedValueOnce({ opcoes: opcoesCriacao });

    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await act(async () => {
      await expect(result.current.cadastrar.mutateAsync('Notebook')).rejects.toMatchObject({
        name: 'NotAllowedError',
      });
    });
    expect(mocks.invokeEdge).toHaveBeenCalledTimes(1);
  });

  it('sem suporte a WebAuthn não chama o servidor', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, []));
    Reflect.deleteProperty(window, 'PublicKeyCredential');
    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await act(async () => {
      await expect(result.current.cadastrar.mutateAsync('Notebook')).rejects.toThrow(/suporta/);
    });
    expect(mocks.invokeEdge).not.toHaveBeenCalled();
  });

  it('testar: pede desafio, assina no dispositivo e o servidor verifica', async () => {
    mocks.from.mockImplementation(() => cadeia({ data: [], error: null }, []));
    const get = vi.fn().mockResolvedValue(
      credencialFalsa({
        authenticatorData: new Uint8Array([5]).buffer,
        signature: new Uint8Array([6]).buffer,
        userHandle: null,
      })
    );
    instalarWebAuthn(vi.fn(), get);
    mocks.invokeEdge
      .mockResolvedValueOnce({
        opcoes: {
          challenge: 'BAU',
          rpId: 'localhost',
          allowCredentials: [{ id: 'AQ', type: 'public-key' }],
        },
      })
      .mockResolvedValueOnce({ verificado: true, passkey_id: 'p-1' });

    const { result } = renderHook(() => usePasskeys(), { wrapper });
    await act(async () => {
      await result.current.testar.mutateAsync();
    });
    expect(mocks.invokeEdge).toHaveBeenNthCalledWith(1, 'webauthn-autenticacao', {
      acao: 'opcoes',
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(mocks.invokeEdge.mock.calls[1][1]).toMatchObject({ acao: 'verificar' });
    expect(mocks.invokeEdge.mock.calls[1][1].resposta.response).toHaveProperty('signature');
  });
});
