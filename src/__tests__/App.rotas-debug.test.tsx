/**
 * E-009 / N-004 — rotas de diagnóstico só existem em DEV.
 *
 * Em build de produção (`import.meta.env.DEV === false`) `/theme-diagnostics`
 * e `/design-system-debug` precisam cair no NotFound; `/status` existe, mas só para
 * administrador (decisão D12; o comportamento sem sessão está em status-protegida.test.tsx).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, cleanup } from '@testing-library/react';

const passa = ({ children }: { children?: ReactNode }) => <>{children}</>;
const nada = () => null;

vi.mock('@/components/ui/toaster', () => ({ Toaster: nada }));
vi.mock('@/components/ui/tooltip', () => ({ TooltipProvider: passa }));
vi.mock('@/components/theme/ThemeProvider', () => ({ ThemeProvider: passa }));
vi.mock('@/hooks/AuthProvider', () => ({ AuthProvider: passa }));
vi.mock('@/components/layout/KeyboardShortcutsProvider', () => ({
  KeyboardShortcutsProvider: passa,
}));
vi.mock('@/components/providers/DataPrefetcher', () => ({ DataPrefetcher: passa }));
vi.mock('@/components/providers/NavigationTracker', () => ({ NavigationTracker: nada }));
vi.mock('@/components/error/ErrorBoundary', () => ({ ErrorBoundary: passa }));
vi.mock('@/components/ui/loading-skeleton', () => ({
  PageLoading: () => <p>page-loading-neutro</p>,
}));
vi.mock('@/components/command-palette/CommandPalette', () => ({ CommandPalette: nada }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/components/common/StartupDiagnostic', () => ({ StartupDiagnostic: passa }));
vi.mock('@/components/layout/transitions', () => ({ TransitionProvider: passa }));
vi.mock('@/hooks/useSelectiveEmpresaInvalidation', () => ({
  useSelectiveEmpresaInvalidation: () => {},
}));
vi.mock('@/components/navigation/ModalHistoryManager', () => ({ ModalHistoryManager: nada }));
vi.mock('@/components/navigation/UnsavedGuardProvider', () => ({ UnsavedGuardProvider: passa }));
vi.mock('@/routes/analiseRoutes', () => ({ analiseRoutes: nada }));
vi.mock('@/routes/contabilRoutes', () => ({ contabilRoutes: nada }));
vi.mock('@/routes/financeiroRoutes', () => ({ financeiroRoutes: nada }));
vi.mock('@/routes/geralRoutes', () => ({ geralRoutes: nada }));
vi.mock('@/routes/fiscalRoutes', () => ({ fiscalRoutes: nada }));
vi.mock('@/routes/adminRoutes', () => ({ adminRoutes: nada }));
vi.mock('@/routes/reformaTributariaRoutes', () => ({ reformaTributariaRoutes: nada }));
vi.mock('@/routes/tributarioRoutes', () => ({ tributarioRoutes: nada }));
vi.mock('@/routes/layoutRoutes', async () => {
  const { Outlet } = await import('react-router-dom');
  return { LayoutProtegido: nada, LayoutPublico: () => <Outlet /> };
});
vi.mock('@/pages/ThemeDiagnostics', () => ({ default: () => <p>pagina-theme-diagnostics</p> }));
vi.mock('@/pages/design-system-debug', () => ({ default: () => <p>pagina-ds-debug</p> }));
vi.mock('@/pages/StatusPage', () => ({ default: () => <p>pagina-status</p> }));
vi.mock('@/components/auth/ProtectedRoute', () => ({
  ProtectedRoute: ({
    requiredRoles,
    children,
  }: {
    requiredRoles?: string[];
    children?: ReactNode;
  }) => (
    <div data-testid="rota-protegida" data-papeis={requiredRoles?.join(',')}>
      {children}
    </div>
  ),
}));
vi.mock('@/pages/NotFound', () => ({ default: () => <p>pagina-not-found</p> }));

async function renderEm(path: string, dev: boolean) {
  vi.stubEnv('DEV', dev);
  vi.resetModules();
  window.history.pushState({}, '', path);
  const { default: App } = await import('../App');
  render(<App />);
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('rotas de diagnóstico (E-009 / N-004)', () => {
  it.each(['/theme-diagnostics', '/design-system-debug'])(
    'em produção, %s cai no NotFound',
    async (path) => {
      await renderEm(path, false);
      expect(await screen.findByText('pagina-not-found')).toBeInTheDocument();
      expect(screen.queryByText('pagina-theme-diagnostics')).not.toBeInTheDocument();
      expect(screen.queryByText('pagina-ds-debug')).not.toBeInTheDocument();
    }
  );

  it('em DEV, /theme-diagnostics continua disponível', async () => {
    await renderEm('/theme-diagnostics', true);
    expect(await screen.findByText('pagina-theme-diagnostics')).toBeInTheDocument();
  });

  it('em produção, /status existe e exige administrador', async () => {
    await renderEm('/status', false);
    expect(await screen.findByText('pagina-status')).toBeInTheDocument();
    expect(screen.getByTestId('rota-protegida')).toHaveAttribute('data-papeis', 'admin');
  });
});

// N-072: o Suspense de App.tsx só dispara em rota lazy FORA do LayoutProtegido
// (as protegidas suspendem no Suspense do layout, com o esqueleto dentro do
// shell — E-066). Fora do layout não existe shell, então o fallback é neutro:
// uma URL de 404 não pode piscar sidebar/header antes da tela cheia do NotFound.
describe('fallback do Suspense de App.tsx (N-072)', () => {
  it('URL inexistente (/authx) mostra PageLoading neutro e depois o NotFound', async () => {
    await renderEm('/authx', false);
    expect(screen.getByText('page-loading-neutro')).toBeInTheDocument();
    expect(document.querySelector('aside')).toBeNull();
    expect(await screen.findByText('pagina-not-found')).toBeInTheDocument();
  });
});
