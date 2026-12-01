/**
 * E-091 - botões só-ícone do Header têm nome acessível e a contagem de
 * notificações é anunciada por região viva.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';

expect.extend(axeMatchers as never);

const mocks = vi.hoisted(() => ({ alertas: [] as Array<{ id: string; lido: boolean }> }));

vi.mock('@/components/theme/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', setTheme: vi.fn(), resetTheme: vi.fn(), isDark: true }),
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { email: 'ana@exemplo.com' },
    profile: { full_name: 'Ana Souza' },
    role: 'admin',
    roleAtual: 'admin',
    currentEmpresaId: null,
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useAlertas', () => ({ useAlertas: () => ({ data: mocks.alertas }) }));
vi.mock('@/hooks/useUserEmpresas', () => ({ useUserEmpresas: () => ({ data: [] }) }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { changeLanguage: vi.fn() } }),
}));
vi.mock('./KeyboardShortcutsDialog', () => ({ KeyboardShortcutsDialog: () => null }));
vi.mock('@/components/empresa/EmpresaScopeBar', () => ({ EmpresaScopeBar: () => null }));

import { Header } from './Header';

function renderHeader() {
  return render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>
  );
}

describe('Header - nomes acessíveis (E-091)', () => {
  it('idioma, tema e notificações têm aria-label e title', () => {
    mocks.alertas = [];
    renderHeader();
    for (const nome of ['Idioma', 'Tema', 'Notificações']) {
      const botao = screen.getByRole('button', { name: nome });
      expect(botao).toHaveAttribute('title', nome);
    }
  });

  it('contagem de não lidas entra no nome do sino e numa região viva', () => {
    mocks.alertas = [
      { id: '1', lido: false },
      { id: '2', lido: false },
      { id: '3', lido: true },
    ];
    renderHeader();
    expect(screen.getByRole('button', { name: 'Notificações (2 não lidas)' })).toBeInTheDocument();
    const viva = screen.getByText('2 notificações não lidas');
    expect(viva).toHaveAttribute('aria-live', 'polite');
  });

  it('axe: nenhum botão sem nome no Header', async () => {
    mocks.alertas = [{ id: '1', lido: false }];
    const { container } = renderHeader();
    const results = await axe(container, {
      runOnly: { type: 'rule', values: ['button-name'] },
    });
    expect(results).toHaveNoViolations();
  });
});
