/**
 * N-064 - numa tela de lista paginada com trilha, só a sidebar marca
 * aria-current="page"; a folha do breadcrumb é "location" e a página
 * numérica da paginação é "true".
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Pagination } from '@/components/ui/pagination';

vi.mock('@/hooks/useAprovacoesPendentesCount', () => ({
  useAprovacoesPendentesCount: () => ({ count: 0 }),
}));
vi.mock('@/hooks/useAlertas', () => ({ useAlertasNaoLidos: () => ({ data: 0 }) }));
vi.mock('@/hooks/useAlertasTributariosCount', () => ({
  useAlertasTributariosCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useWhatsAppUnreadCount', () => ({
  useWhatsAppUnreadCount: () => ({ data: 0 }),
}));
vi.mock('@/hooks/useRealtimeAlertas', () => ({ useRealtimeAlertas: () => undefined }));
vi.mock('@/hooks/useRealtimeAnomalias', () => ({ useRealtimeAnomalias: () => undefined }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, fallback: string) => fallback }),
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({
    availableEmpresas: [],
    currentEmpresaId: null,
    focusEmpresa: () => undefined,
  }),
}));
vi.mock('./QuickCreateButton', () => ({ QuickCreateButton: () => null }));

import { SidebarNavGroups } from './SidebarNavGroups';
import { ResponsiveSidebar } from '../ResponsiveSidebar';

describe('aria-current="page" único por tela (N-064)', () => {
  it('sidebar + breadcrumb + paginação: só a sidebar marca "page"', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/contas-pagar']}>
        <SidebarNavGroups collapsed={false} />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Início</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Contas a Pagar</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Pagination currentPage={2} totalPages={5} onPageChange={() => {}} />
      </MemoryRouter>
    );

    const paginas = container.querySelectorAll('[aria-current="page"]');
    expect(paginas).toHaveLength(1);
    expect(paginas[0]).toHaveAccessibleName(/Contas a Pagar/);
    expect(paginas[0].closest('nav')).toHaveAttribute('id', 'main-nav');

    const trilha = screen.getByRole('navigation', { name: 'Trilha de navegação' });
    expect(within(trilha).getByText('Contas a Pagar')).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute(
      'aria-current',
      'true'
    );
  });

  it('sidebar desktop real: Recentes e Favoritos com a página atual não repetem "page"', () => {
    // A página atual já está nos Recentes (NavigationTracker) e nos Favoritos,
    // como fica depois de um reload: useRecentItems lê do localStorage.
    const salvos: Record<string, string> = {
      'promo-recent-items': JSON.stringify([
        { path: '/contas-pagar', label: 'Contas a Pagar', timestamp: Date.now() },
      ]),
      'promo-favorite-items': JSON.stringify([{ path: '/contas-pagar', label: 'Contas a Pagar' }]),
    };
    const getItem = vi.mocked(localStorage.getItem);
    getItem.mockImplementation((k: string) => salvos[k] ?? null);
    try {
      const { container } = render(
        <MemoryRouter initialEntries={['/contas-pagar']}>
          <ResponsiveSidebar collapsed={false} onCollapseChange={() => {}} />
        </MemoryRouter>
      );

      // Os atalhos de Recentes e Favoritos para a página atual estão na tela.
      const atalhos = screen
        .getAllByRole('link', { name: 'Contas a Pagar' })
        .filter((a) => !a.closest('#main-nav'));
      expect(atalhos).toHaveLength(2);
      atalhos.forEach((a) => expect(a).not.toHaveAttribute('aria-current'));

      const paginas = container.querySelectorAll('[aria-current="page"]');
      expect(paginas).toHaveLength(1);
      expect(paginas[0].closest('nav')).toHaveAttribute('id', 'main-nav');
    } finally {
      getItem.mockReset();
    }
  });
});
