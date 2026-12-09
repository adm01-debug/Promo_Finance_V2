/**
 * E-032 — papel efetivo sem herança de outra empresa: admin na empresa A, sem
 * vínculo em B, não pode ganhar `hasRole(['admin'])` quando B está ativa.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  empresaAtual: null as string | null,
  vinculos: {} as Record<string, Array<{ role: string }>>,
  // Segura a resposta de `user_empresas` de uma empresa até o teste liberar.
  portoes: {} as Record<string, Promise<void>>,
}));

vi.mock('@/hooks/useUserEmpresas', () => ({
  getCurrentEmpresaId: () => mocks.empresaAtual,
}));
vi.mock('@/lib/sso-sync', () => ({
  broadcastSsoSlo: vi.fn(),
  subscribeSsoSlo: () => () => undefined,
}));
vi.mock('@/lib/auth-cleanup', () => ({ runAuthCleanup: vi.fn() }));
vi.mock('@/lib/sso-slo-state', () => ({ setSloFailure: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => {
  // Builder encadeável: guarda os filtros `.eq()` e resolve conforme a tabela.
  const builder = (tabela: string) => {
    const filtros: Record<string, unknown> = {};
    const resolver = () => {
      if (tabela === 'profiles') return { data: null, error: null };
      if (tabela === 'user_roles') return { data: [{ role: 'admin' }], error: null };
      if (tabela === 'user_empresas') {
        const empresa = filtros.empresa_id as string;
        return { data: mocks.vinculos[empresa] ?? [], error: null };
      }
      return { data: null, error: null };
    };
    const b = {
      select: () => b,
      eq: (col: string, val: unknown) => {
        filtros[col] = val;
        return b;
      },
      maybeSingle: () => Promise.resolve(resolver()),
      then: (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
        const portao =
          tabela === 'user_empresas' ? mocks.portoes[filtros.empresa_id as string] : undefined;
        return Promise.resolve(portao)
          .then(() => resolver())
          .then(ok, err);
      },
    };
    return b;
  };
  return {
    supabase: {
      from: (t: string) => builder(t),
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
        getSession: () =>
          Promise.resolve({ data: { session: { user: { id: 'u1', email: 'a@b.c' } } } }),
        signOut: vi.fn(),
      },
      functions: { invoke: vi.fn() },
    },
  };
});

import { AuthProvider } from '../AuthProvider';
import { useAuth } from '../useAuth';

function Sonda() {
  const { isRoleLoading, hasRole, isAdmin } = useAuth();
  if (isRoleLoading) return <p>carregando</p>;
  return (
    <p>
      admin={String(hasRole(['admin']))} isAdmin={String(isAdmin)}
    </p>
  );
}

/** Mostra o papel mesmo durante o carregamento, para flagrar herança no intervalo. */
function SondaCrua() {
  const { isRoleLoading, hasRole, isAdmin } = useAuth();
  return (
    <p>
      carregando={String(isRoleLoading)} admin={String(hasRole(['admin']))} isAdmin=
      {String(isAdmin)}
    </p>
  );
}

/** Mostra também se o usuário já chegou, para cravar o instante do commit. */
function SondaUsuario() {
  const { user, isRoleLoading, hasRole, isAdmin } = useAuth();
  return (
    <p>
      user={user ? '1' : '0'} carregando={String(isRoleLoading)} admin=
      {String(hasRole(['admin']))} isAdmin={String(isAdmin)}
    </p>
  );
}

function renderProvider(sonda = <Sonda />) {
  // `retry: false` e sem cache entre testes: uma re-tentativa em voo do teste
  // anterior reaproveita os mocks e responde com o vínculo errado, o que faz a
  // asserção síncrona logo após a troca de empresa ver `carregando=false`.
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>{sonda}</AuthProvider>
    </QueryClientProvider>
  );
}

function trocarEmpresa(id: string) {
  mocks.empresaAtual = id;
  act(() => {
    window.dispatchEvent(new CustomEvent('current-empresa-changed', { detail: id }));
  });
}

function portao() {
  let abrir = () => undefined as void;
  const p = new Promise<void>((r) => {
    abrir = r;
  });
  return { p, abrir };
}

beforeEach(() => {
  mocks.vinculos = { 'empresa-a': [{ role: 'admin' }], 'empresa-b': [] };
  mocks.portoes = {};
});

describe('AuthProvider — papel efetivo por empresa (E-032)', () => {
  it('admin em A sem vínculo em B: em B hasRole(["admin"]) é false', async () => {
    mocks.empresaAtual = 'empresa-b';
    renderProvider();
    expect(await screen.findByText('admin=false isAdmin=false')).toBeInTheDocument();
  });

  it('na empresa A (com vínculo admin) hasRole(["admin"]) é true', async () => {
    mocks.empresaAtual = 'empresa-a';
    renderProvider();
    expect(await screen.findByText('admin=true isAdmin=true')).toBeInTheDocument();
  });

  it('troca A→B: papel de A não vale em B enquanto a resposta de B não chega', async () => {
    mocks.empresaAtual = 'empresa-a';
    renderProvider(<SondaCrua />);
    expect(await screen.findByText('carregando=false admin=true isAdmin=true')).toBeInTheDocument();

    const b = portao();
    mocks.portoes['empresa-b'] = b.p;
    trocarEmpresa('empresa-b');
    // Logo após a troca: sem papel herdado e com o gate em "carregando". O
    // portão de B continua fechado, então `findByText` não pode resolver por
    // acaso — e esperar não deixa a asserção refém do instante em que o efeito
    // de montagem devolve o controle ao event loop.
    expect(
      await screen.findByText('carregando=true admin=false isAdmin=false')
    ).toBeInTheDocument();

    await act(async () => b.abrir());
    expect(
      await screen.findByText('carregando=false admin=false isAdmin=false')
    ).toBeInTheDocument();
  });

  it('troca A→B→C: resposta atrasada de B não vale com C ativa', async () => {
    mocks.vinculos = {
      'empresa-a': [{ role: 'visualizador' }],
      'empresa-b': [{ role: 'admin' }],
      'empresa-c': [],
    };
    mocks.empresaAtual = 'empresa-a';
    renderProvider(<SondaCrua />);
    await screen.findByText('carregando=false admin=false isAdmin=false');

    const b = portao();
    mocks.portoes['empresa-b'] = b.p;
    trocarEmpresa('empresa-b');
    trocarEmpresa('empresa-c');
    await screen.findByText('carregando=false admin=false isAdmin=false');

    await act(async () => b.abrir());
    expect(screen.getByText('carregando=false admin=false isAdmin=false')).toBeInTheDocument();
  });

  it('troca disparada no commit do login não se perde (E-032)', async () => {
    // Reproduz a corrida que derrubava o Quality Gate: o commit que grava
    // `user` acontece, mas o efeito que registra o listener de troca só roda
    // num macrotask depois. Um `current-empresa-changed` nessa janela caía no
    // handler antigo (user=null), que só trocava `currentEmpresaId` e descartava
    // a troca — deixando o papel da empresa A valendo na empresa B.
    mocks.empresaAtual = 'empresa-a';
    const { container } = renderProvider(<SondaUsuario />);

    // Fora do ambiente de `act` (como o RTL faz nos utilitários assíncronos):
    // o commit precisa ser entregue pelo scheduler do React, não pela fila do
    // `act`, senão a janela que estamos exercitando não existe.
    const actEnvAnterior = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean })
      .IS_REACT_ACT_ENVIRONMENT;
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
    try {
      await new Promise<void>((resolve) => {
        const obs = new MutationObserver(() => {
          if (!container.textContent?.includes('user=1')) return;
          obs.disconnect();
          // Microtask do MutationObserver: antes do flush dos efeitos passivos.
          mocks.empresaAtual = 'empresa-b';
          window.dispatchEvent(
            new CustomEvent('current-empresa-changed', { detail: 'empresa-b' })
          );
          resolve();
        });
        obs.observe(container, { subtree: true, childList: true, characterData: true });
      });

      await waitFor(() =>
        expect(screen.getByText(/carregando=false admin=false isAdmin=false/)).toBeInTheDocument()
      );
    } finally {
      (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
        actEnvAnterior;
    }
  });

  it('sem empresa selecionada vale o papel global de user_roles', async () => {
    mocks.empresaAtual = null;
    renderProvider();
    await waitFor(() => expect(screen.getByText('admin=true isAdmin=true')).toBeInTheDocument());
  });
});
