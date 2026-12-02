/**
 * N-014/N-058 — as três telas de filtros usavam `<Link to="/configuracoes">`
 * rotulado Voltar: destino fixo, sem passar pelo useSmartBack nem pela guarda
 * de alterações não salvas. Agora usam o BackButton.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactElement } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { resetNavStack } from '@/lib/navigation';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isAdminGlobal: true, currentEmpresaId: 'e1' }),
}));

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: () => {
      throw new Error('sem rede no teste');
    },
  },
}));

vi.mock('../admin/shared-filters-admin/useSharedFiltersAdmin', () => ({
  useSharedFiltersAdmin: () => ({
    rows: [],
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
    ownersMap: {},
    empresasMap: {},
    empresaIds: [],
    updateRoles: { mutate: vi.fn(), isPending: false },
    revokeAll: { mutate: vi.fn(), isPending: false },
    importBundle: { mutate: vi.fn(), isPending: false },
    handleExport: vi.fn(),
  }),
}));

vi.mock('../configuracoes/filtros-salvos/useFiltrosSalvosDiagnostics', () => ({
  useFiltrosSalvosDiagnostics: () => ({
    diagnostics: [],
    catalog: [],
    globalSyncing: false,
    hydrationEvents: [],
    refreshOne: vi.fn(),
    refreshAll: vi.fn(),
  }),
}));

import SharedFiltersAdmin from '../admin/SharedFiltersAdmin';
import MinhasPreferencias from '../configuracoes/MinhasPreferencias';
import FiltrosSalvos from '../configuracoes/FiltrosSalvos';

function LocalAtual() {
  const location = useLocation();
  return <div data-testid="local">{location.pathname}</div>;
}

function renderEm(rota: string, pagina: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[rota]}>
        <TooltipProvider>
          <Routes>
            <Route path={rota} element={pagina} />
            <Route path="*" element={<LocalAtual />} />
          </Routes>
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const TELAS: [string, string, () => ReactElement][] = [
  ['Filtros Compartilhados', '/admin/filtros-compartilhados', () => <SharedFiltersAdmin />],
  ['Minhas preferências', '/configuracoes/preferencias', () => <MinhasPreferencias />],
  ['Filtros salvos', '/configuracoes/filtros-salvos', () => <FiltrosSalvos />],
];

describe('Voltar das telas de filtros (N-014/N-058)', () => {
  beforeEach(() => {
    resetNavStack();
  });

  for (const [nome, rota, montar] of TELAS) {
    it(`${nome}: o Voltar é botão (BackButton), não link fixo`, () => {
      renderEm(rota, montar());
      // BackButton renderiza <button>; o Link antigo renderizava <a href>.
      expect(screen.getByRole('button', { name: 'Voltar para Configurações' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /^Voltar/ })).not.toBeInTheDocument();
    });

    it(`${nome}: sem histórico in-app, o Voltar sobe para /configuracoes`, async () => {
      renderEm(rota, montar());
      await userEvent.click(screen.getByRole('button', { name: 'Voltar para Configurações' }));
      expect(screen.getByTestId('local')).toHaveTextContent(/^\/configuracoes$/);
    });
  }
});
