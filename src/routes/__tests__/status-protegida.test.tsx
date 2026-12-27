/**
 * E013 / SEG-26 - a rota `/status` sai do layout publico e passa a exigir
 * sessao + papel admin (decisao D12, opcao A).
 *
 * Dois niveis:
 *   1. comportamento: sem sessao, o ProtectedRoute manda para /auth preservando
 *      o destino e nao renderiza o painel de status;
 *   2. contrato: a rota em App.tsx esta dentro de ProtectedRoute admin.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const auth = vi.hoisted(() => ({
  user: null as null | { id: string; email: string },
  role: null as string | null,
  roleAtual: null as string | null,
  currentEmpresaId: null as string | null,
  isRoleLoading: false,
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useNivelGarantia', () => ({
  useNivelGarantia: () => ({ desafioPendente: false, carregando: false }),
}));

import { TooltipProvider } from '@/components/ui/tooltip';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

function DestinoStatus() {
  return <div>painel de status interno</div>;
}

function renderStatus() {
  return render(
    <MemoryRouter initialEntries={['/status']}>
      <TooltipProvider>
        <Routes>
          <Route path="/auth" element={<div>tela de login</div>} />
          <Route
            path="/status"
            element={
              <ProtectedRoute requiredRoles={['admin']}>
                <DestinoStatus />
              </ProtectedRoute>
            }
          />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('rota /status (E013)', () => {
  beforeEach(() => {
    auth.user = null;
    auth.role = null;
    auth.roleAtual = null;
    auth.currentEmpresaId = null;
    auth.isRoleLoading = false;
  });

  it('sem sessao leva ao login e nao mostra o painel', () => {
    renderStatus();
    expect(screen.getByText('tela de login')).toBeInTheDocument();
    expect(screen.queryByText('painel de status interno')).not.toBeInTheDocument();
  });

  it('usuario sem papel admin nao ve o painel', () => {
    auth.user = { id: 'u1', email: 'a@b.com' };
    auth.role = 'usuario';
    auth.roleAtual = 'usuario';
    renderStatus();
    expect(screen.queryByText('painel de status interno')).not.toBeInTheDocument();
  });

  it('admin ve o painel', () => {
    auth.user = { id: 'u1', email: 'a@b.com' };
    auth.role = 'admin';
    auth.roleAtual = 'admin';
    renderStatus();
    expect(screen.getByText('painel de status interno')).toBeInTheDocument();
  });
});

describe('declaracao da rota em App.tsx', () => {
  it('monta StatusPage dentro de ProtectedRoute admin', () => {
    const app = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8');
    const inicio = app.indexOf('path="/status"');
    expect(inicio).toBeGreaterThan(-1);
    const bloco = app.slice(inicio, inicio + 400);
    expect(bloco).toContain("requiredRoles={['admin']}");
    expect(bloco).toContain('<StatusPage />');
    expect(app).not.toContain('<Route path="/status" element={<StatusPage />} />');
  });
});
