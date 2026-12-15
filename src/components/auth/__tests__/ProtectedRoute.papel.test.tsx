/**
 * E-031 — o gate não pode negar antes de o papel chegar (E-030 depende disto:
 * sem ele, `requiredRoles` só trocaria o furo por um "Acesso restrito" piscando).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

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

const empresaGuard = vi.hoisted(() => vi.fn());
vi.mock('../EmpresaGuard', () => ({
  EmpresaGuard: (props: { children: unknown }) => {
    empresaGuard(props);
    return props.children;
  },
}));

import { ProtectedRoute } from '../ProtectedRoute';

function renderRota(requiredRoles: ('admin' | 'financeiro')[], rota = '/usuarios') {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <ProtectedRoute requiredRoles={requiredRoles}>
          <p>conteúdo restrito</p>
        </ProtectedRoute>
      </TooltipProvider>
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
    // N-013: o Voltar do cartão é o BackButton e anuncia o destino.
    expect(screen.getByRole('button', { name: 'Voltar para Configurações' })).toBeInTheDocument();
  });

  it('E-032: papel global não é herdado em rota de empresa sem vínculo na empresa ativa', () => {
    auth({ role: 'admin', roleAtual: null, currentEmpresaId: 'empresa-b' });
    renderRota(['admin', 'financeiro'], '/contas-pagar');

    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
    expect(screen.getByText('Não definido')).toBeInTheDocument();
  });

  it.each(['/usuarios', '/contas-pagar'])(
    'E-106: bloqueio de perfil em %s não é mascarado pelo gate de empresa',
    (rota) => {
      auth({
        isRoleLoading: false,
        role: 'visualizador',
        roleAtual: null,
        hasRole: (roles: string[]) => roles.includes('visualizador'),
      });
      renderRota(['admin', 'financeiro'], rota);

      expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
      expect(empresaGuard).not.toHaveBeenCalled();
    }
  );

  it('E-032: rotas de escopo global (/usuarios, /admin/*) avaliam o papel global', () => {
    auth({ role: 'admin', roleAtual: null, currentEmpresaId: 'empresa-b' });
    renderRota(['admin'], '/admin/sso');

    expect(screen.getByText('conteúdo restrito')).toBeInTheDocument();
  });
});
