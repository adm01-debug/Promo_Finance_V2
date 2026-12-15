/**
 * E-032 — /admin/sso é tela de escopo global: o admin global (user_roles)
 * entra mesmo sem papel na empresa ativa, igual ao gate do ProtectedRoute.
 * Antes a página usava `isAdmin` (papel da empresa ativa) e devolvia para '/'.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  papelGlobal: 'admin' as string,
  vinculoEmpresa: [] as Array<{ role: string }>,
}));

vi.mock('@/hooks/useUserEmpresas', () => ({
  getCurrentEmpresaId: () => 'empresa-b',
}));
vi.mock('@/lib/sso-sync', () => ({
  broadcastSsoSlo: vi.fn(),
  subscribeSsoSlo: () => () => undefined,
}));
vi.mock('@/lib/auth-cleanup', () => ({ runAuthCleanup: vi.fn() }));
vi.mock('@/lib/sso-slo-state', () => ({ setSloFailure: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (tabela: string) => {
    const resolver = () => {
      if (tabela === 'user_roles') return { data: [{ role: mocks.papelGlobal }], error: null };
      if (tabela === 'user_empresas') return { data: mocks.vinculoEmpresa, error: null };
      return { data: null, error: null };
    };
    const b = {
      select: () => b,
      eq: () => b,
      maybeSingle: () => Promise.resolve(resolver()),
      then: (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) =>
        Promise.resolve(resolver()).then(ok, err),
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

// Abas pesadas fora do escopo do teste.
vi.mock('@/components/admin/sso/SSOProvidersList', () => ({ SSOProvidersList: () => null }));
vi.mock('@/components/admin/sso/SSOWizardDialog', () => ({ SSOWizardDialog: () => null }));
vi.mock('@/components/admin/sso/SSOMetricsPanel', () => ({ SSOMetricsPanel: () => null }));
vi.mock('@/components/admin/sso/SSODocumentacao', () => ({ SSODocumentacao: () => null }));
vi.mock('@/components/admin/sso/ScimTokensTab', () => ({ ScimTokensTab: () => null }));
vi.mock('@/components/admin/sso/SSOSandboxPanel', () => ({ SSOSandboxPanel: () => null }));
vi.mock('@/components/admin/sso/SSOUserGroupsTab', () => ({ SSOUserGroupsTab: () => null }));

import { AuthProvider } from '@/hooks/AuthProvider';
import { useAuth } from '@/hooks/useAuth';
import SSOAdmin from '../SSOAdmin';

/** Faz o papel do ProtectedRoute: só renderiza a página com o papel carregado. */
function EsperaPapel({ children }: { children: ReactNode }) {
  const { isRoleLoading } = useAuth();
  return isRoleLoading ? <p>carregando</p> : <>{children}</>;
}

function renderSso() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin/sso']}>
          <Routes>
            <Route path="/" element={<p>inicio</p>} />
            <Route
              path="/admin/sso"
              element={
                <EsperaPapel>
                  <SSOAdmin />
                </EsperaPapel>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.papelGlobal = 'admin';
  mocks.vinculoEmpresa = [];
});

describe('SSOAdmin — papel global em rota de escopo global (E-032)', () => {
  it('admin global sem papel na empresa ativa abre a página', async () => {
    renderSso();
    // N-081: o título vem do PageHeader (texto quebrado por palavra no h1).
    expect(
      await screen.findByRole('heading', { level: 1, name: 'SSO Empresarial' })
    ).toBeInTheDocument();
  });

  it('admin global com vínculo financeiro na empresa ativa abre a página', async () => {
    mocks.vinculoEmpresa = [{ role: 'financeiro' }];
    renderSso();
    // N-081: o título vem do PageHeader (texto quebrado por palavra no h1).
    expect(
      await screen.findByRole('heading', { level: 1, name: 'SSO Empresarial' })
    ).toBeInTheDocument();
  });

  it('admin só na empresa ativa (global financeiro) volta para o início', async () => {
    mocks.papelGlobal = 'financeiro';
    mocks.vinculoEmpresa = [{ role: 'admin' }];
    renderSso();
    expect(await screen.findByText('inicio')).toBeInTheDocument();
    expect(screen.queryByText('SSO Empresarial')).not.toBeInTheDocument();
  });
});
