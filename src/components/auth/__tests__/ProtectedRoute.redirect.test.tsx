/**
 * N-185 - deep-link anônimo: ProtectedRoute manda para /auth com
 * ?redirect=<path+query> codificado, para o login voltar ao destino.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ auth: {} as Record<string, unknown> }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useSmartBack', () => ({ useSmartBack: () => ({ goBack: vi.fn() }) }));
vi.mock('@/hooks/useNivelGarantia', () => ({
  useNivelGarantia: () => ({ carregando: false, desafioPendente: false }),
}));
vi.mock('../MfaChallenge', () => ({ MfaChallenge: () => null }));
vi.mock('../EmpresaGuard', () => ({
  EmpresaGuard: ({ children }: { children: unknown }) => children,
}));

import { ProtectedRoute } from '../ProtectedRoute';

function TelaAuth() {
  const { pathname, search } = useLocation();
  return <p data-testid="auth">{pathname + search}</p>;
}

function renderEm(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/auth" element={<TelaAuth />} />
        <Route
          path="*"
          element={
            <ProtectedRoute>
              <p>conteúdo liberado</p>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

function logado(user: unknown) {
  mocks.auth = {
    user,
    role: 'admin',
    roleAtual: 'admin',
    isLoading: false,
    isRoleLoading: false,
    hasRole: () => true,
  };
}

beforeEach(() => logado(null));

describe('ProtectedRoute - ?redirect= no deep-link anônimo (N-185)', () => {
  it('sem sessão vai para /auth com o caminho e a query codificados', () => {
    renderEm('/contas-pagar?status=vencido&pagina=2');

    const url = screen.getByTestId('auth').textContent ?? '';
    expect(url).toBe(
      `/auth?redirect=${encodeURIComponent('/contas-pagar?status=vencido&pagina=2')}`
    );
    // O que o login lê (redirectPosLogin) é o destino original, query inteira.
    expect(new URLSearchParams(url.split('?')[1]).get('redirect')).toBe(
      '/contas-pagar?status=vencido&pagina=2'
    );
    expect(screen.queryByText('conteúdo liberado')).not.toBeInTheDocument();
  });

  it('rota sem query preserva só o caminho', () => {
    renderEm('/fornecedores/123');

    expect(screen.getByTestId('auth')).toHaveTextContent(
      `/auth?redirect=${encodeURIComponent('/fornecedores/123')}`
    );
  });

  it('com sessão não redireciona e renderiza a rota', () => {
    logado({ id: 'u1', email: 'a@b.c' });
    renderEm('/contas-pagar?status=vencido');

    expect(screen.getByText('conteúdo liberado')).toBeInTheDocument();
    expect(screen.queryByTestId('auth')).not.toBeInTheDocument();
  });
});
