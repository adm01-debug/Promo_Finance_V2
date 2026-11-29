/**
 * E-031 — o gate não pode negar antes de o papel chegar (E-030 depende disto:
 * sem ele, `requiredRoles` só trocaria o furo por um "Acesso restrito" piscando).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>,
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useNivelGarantia', () => ({
  useNivelGarantia: () => ({
    atual: 'aal1',
    proximo: 'aal1',
    carregando: false,
    desafioPendente: false,
    recarregar: () => Promise.resolve(),
  }),
}));

vi.mock('@/hooks/useSmartBack', () => ({ useSmartBack: () => ({ goBack: vi.fn() }) }));
vi.mock('../EmpresaGuard', () => ({
  EmpresaGuard: ({ children }: { children: unknown }) => children,
}));

import { ProtectedRoute } from '../ProtectedRoute';

function renderRota(requiredRoles: ('admin' | 'financeiro')[]) {
  return render(
    <MemoryRouter initialEntries={['/usuarios']}>
      <ProtectedRoute requiredRoles={requiredRoles}>
        <p>conteúdo restrito</p>
      </ProtectedRoute>
    </MemoryRouter>
  );
}

function auth(overrides: Record<string, unknown>) {
  mocks.auth = {
    user: { id: 'u1', email: 'a@b.c' },
    role: null,
    roleAtual: null,
    isLoading: false,
    isRoleLoading: false,
    hasRole: (roles: string[]) => roles.includes('admin'),
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe('ProtectedRoute + papel', () => {
  it('mostra carregando enquanto o papel não resolveu, sem "Acesso restrito"', () => {
    auth({ isRoleLoading: true, hasRole: () => false });
    renderRota(['admin']);

    expect(screen.getByText('Carregando...')).toBeInTheDocument();
    expect(screen.queryByText('Acesso restrito')).not.toBeInTheDocument();
  });

  it('libera a rota quando o papel chega', () => {
    auth({ isRoleLoading: false, role: 'admin' });
    renderRota(['admin']);

    expect(screen.getByText('conteúdo restrito')).toBeInTheDocument();
  });

  it('usuário visualizador recebe "Acesso restrito"', () => {
    auth({
      isRoleLoading: false,
      role: 'visualizador',
      hasRole: (roles: string[]) => roles.includes('visualizador'),
    });
    renderRota(['admin']);

    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
    expect(screen.queryByText('conteúdo restrito')).not.toBeInTheDocument();
  });
});
