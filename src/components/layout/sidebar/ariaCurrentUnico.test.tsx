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

import { SidebarNavGroups } from './SidebarNavGroups';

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
});
