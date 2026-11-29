/**
 * E-029 ? sem este gate, quem tem TOTP cadastrado entrava direto com a senha
 * s?, e o back-end que exige `aal2` trancava o admin para fora sem tela.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  auth: {} as Record<string, unknown>,
  nivel: {} as Record<string, unknown>,
  verifyCode: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useSmartBack', () => ({ useSmartBack: () => ({ goBack: vi.fn() }) }));
vi.mock('@/hooks/useNivelGarantia', () => ({ useNivelGarantia: () => mocks.nivel }));
vi.mock('@/hooks/useMFA', () => ({ useMFA: () => ({ verifyCode: mocks.verifyCode }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signOut: vi.fn() } },
}));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('../EmpresaGuard', () => ({
  EmpresaGuard: ({ children }: { children: unknown }) => children,
}));

import { ProtectedRoute } from '../ProtectedRoute';

function renderRota() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ProtectedRoute>
        <p>conte?do liberado</p>
      </ProtectedRoute>
    </MemoryRouter>
  );
}

function cenario(overrides: Record<string, unknown>) {
  mocks.auth = {
    user: { id: 'u1', email: 'a@b.c' },
    role: 'admin',
    roleAtual: 'admin',
    isLoading: false,
    isRoleLoading: false,
    hasRole: () => true,
  };
  mocks.nivel = {
    atual: 'aal1',
    proximo: 'aal1',
    carregando: false,
    desafioPendente: false,
    recarregar: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

describe('ProtectedRoute + n?vel de garantia', () => {
  it('libera quem n?o tem fator MFA (aal1 para aal1)', () => {
    cenario({ atual: 'aal1', proximo: 'aal1', desafioPendente: false });
    renderRota();

    expect(screen.getByText('conte?do liberado')).toBeInTheDocument();
    expect(screen.queryByText('Verifica??o em duas etapas')).not.toBeInTheDocument();
  });

  it('bloqueia a rota e pede o c?digo quando h? fator e a sess?o ? aal1', () => {
    cenario({ atual: 'aal1', proximo: 'aal2', desafioPendente: true });
    renderRota();

    expect(screen.getByText('Verifica??o em duas etapas')).toBeInTheDocument();
    expect(screen.queryByText('conte?do liberado')).not.toBeInTheDocument();
  });

  it('libera depois que a sess?o vira aal2', () => {
    cenario({ atual: 'aal2', proximo: 'aal2', desafioPendente: false });
    renderRota();

    expect(screen.getByText('conte?do liberado')).toBeInTheDocument();
  });

  it('n?o decide o acesso enquanto o aal est? sendo lido', () => {
    cenario({ carregando: true, desafioPendente: false });
    renderRota();

    expect(screen.queryByText('conte?do liberado')).not.toBeInTheDocument();
    expect(screen.queryByText('Verifica??o em duas etapas')).not.toBeInTheDocument();
  });
});

