/**
 * N-178 - a paleta montada usa o papel do usuário logado: o admin acha
 * telas que antes não estavam na busca; o visualizador não vê comando
 * para tela que o ProtectedRoute negaria.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { AppRole } from '@/hooks/useAuth';

const papeis = vi.hoisted(() => ({ atual: [] as AppRole[] }));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    hasRole: (exigidos: AppRole[]) => exigidos.some((p) => papeis.atual.includes(p)),
  }),
}));
vi.mock('@/components/theme/ThemeContext', () => ({ useTheme: () => ({ setTheme: vi.fn() }) }));

import { CommandPalette } from './CommandPalette';

// cmdk rola o item selecionado; o jsdom não implementa scrollIntoView.
Element.prototype.scrollIntoView = vi.fn();

function abrirComo(roles: AppRole[]) {
  papeis.atual = roles;
  render(
    <MemoryRouter>
      <CommandPalette />
    </MemoryRouter>
  );
  act(() => {
    window.dispatchEvent(new Event('open-command-palette'));
  });
}

describe('CommandPalette - itens por papel (N-178)', () => {
  it('admin encontra Auditoria SCIM e a Calculadora Tributária', () => {
    abrirComo(['admin']);
    expect(screen.getByText('Auditoria SCIM')).toBeInTheDocument();
    expect(screen.getByText('Calculadora Tributária')).toBeInTheDocument();
    expect(screen.getByText('Tesouraria Multi-CNPJ')).toBeInTheDocument();
  });

  it('visualizador não vê telas restritas, mas vê as abertas', () => {
    abrirComo(['visualizador']);
    expect(screen.queryByText('Auditoria SCIM')).not.toBeInTheDocument();
    expect(screen.queryByText('Tesouraria Multi-CNPJ')).not.toBeInTheDocument();
    expect(screen.queryByText('Logs de Auditoria')).not.toBeInTheDocument();
    expect(screen.getByText('Calculadora Tributária')).toBeInTheDocument();
  });
});
