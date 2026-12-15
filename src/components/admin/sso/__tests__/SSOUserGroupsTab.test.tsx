import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// jsdom não implementa captura de ponteiro nem rolagem, exigidas pelos selects do Radix.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

type Resp = { data: unknown; error: { message: string } | null };

const mocks = vi.hoisted(() => ({
  providers: { data: [], error: null } as Resp,
  grupos: { data: [], error: null } as Resp,
  perfis: { data: [], error: null } as Resp,
  perfisIn: vi.fn(),
  gruposSelect: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'sso_providers') {
        return { select: () => Promise.resolve(mocks.providers) };
      }
      return {
        select: () => ({
          in: (col: string, ids: string[]) => {
            mocks.perfisIn(col, ids);
            return Promise.resolve(mocks.perfis);
          },
        }),
      };
    },
  },
}));

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: (tabela: string) => ({
      select: (cols: string) => {
        mocks.gruposSelect(tabela, cols);
        const b = {
          order: () => b,
          limit: () => Promise.resolve(mocks.grupos),
        };
        return b;
      },
    }),
  },
}));

import { SSOUserGroupsTab } from '../SSOUserGroupsTab';

function renderAba() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SSOUserGroupsTab />
    </QueryClientProvider>
  );
}

const linha = (over: Record<string, unknown> = {}) => ({
  user_id: 'u1',
  provider_id: 'p1',
  groups: ['Financeiro', 'Todos'],
  matched_group: 'Financeiro',
  matched_role: 'financeiro',
  last_synced_at: '2026-03-10T12:30:00Z',
  ...over,
});

beforeEach(() => {
  mocks.providers = {
    data: [
      { id: 'p1', nome: 'Azure Corp', tipo: 'oidc' },
      { id: 'p2', nome: 'Okta Filial', tipo: 'saml' },
    ],
    error: null,
  };
  mocks.grupos = {
    data: [
      linha(),
      linha({
        user_id: 'u2',
        provider_id: 'p2',
        groups: [],
        matched_group: null,
        matched_role: 'admin',
      }),
      linha({ user_id: 'u3', provider_id: 'p-fora', matched_role: 'admin' }),
    ],
    error: null,
  };
  mocks.perfis = {
    data: [{ user_id: 'u1', email: 'ana@promo.com', full_name: 'Ana' }],
    error: null,
  };
  mocks.perfisIn.mockClear();
  mocks.gruposSelect.mockClear();
});

describe('SSOUserGroupsTab', () => {
  it('lista usuário, provedor, grupos, grupo casado e papel; omite provedor sem acesso', async () => {
    renderAba();
    expect(await screen.findByText('ana@promo.com')).toBeInTheDocument();
    expect(screen.getByText('Azure Corp')).toBeInTheDocument();
    expect(screen.getByText('Todos')).toBeInTheDocument();
    expect(screen.getByText('Okta Filial')).toBeInTheDocument();
    // u2 sem perfil visível
    expect(screen.getByText('E-mail indisponível')).toBeInTheDocument();
    // u3 é de provedor fora das empresas acessíveis: não aparece nem busca perfil
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(mocks.perfisIn).toHaveBeenCalledWith('user_id', ['u1', 'u2']);
    expect(mocks.gruposSelect).toHaveBeenCalledWith(
      'sso_user_groups',
      'user_id, provider_id, groups, matched_group, matched_role, last_synced_at'
    );
  });

  it('filtra por papel', async () => {
    const user = userEvent.setup();
    renderAba();
    await screen.findByText('ana@promo.com');
    await user.click(screen.getByRole('combobox', { name: 'Filtrar por papel' }));
    await user.click(await screen.findByRole('option', { name: 'admin' }));
    expect(screen.queryByText('ana@promo.com')).not.toBeInTheDocument();
    expect(screen.getByText('Okta Filial')).toBeInTheDocument();
  });

  it('filtra por provedor e mostra aviso quando nada casa', async () => {
    const user = userEvent.setup();
    renderAba();
    await screen.findByText('ana@promo.com');
    await user.click(screen.getByRole('combobox', { name: 'Filtrar por provedor' }));
    await user.click(await screen.findByRole('option', { name: 'Azure Corp' }));
    expect(screen.queryByText('Okta Filial')).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Filtrar por papel' }));
    await user.click(await screen.findByRole('option', { name: 'admin' }));
    const tabela = screen.getByRole('table');
    expect(
      within(tabela).getByText('Nenhum registro para os filtros selecionados.')
    ).toBeInTheDocument();
  });

  it('estado vazio explica que o SSO ainda não está ativo', async () => {
    mocks.grupos = { data: [], error: null };
    renderAba();
    expect(await screen.findByText(/Nenhum usuário sincronizado via SSO/)).toBeInTheDocument();
    expect(screen.getByText(/SSO ainda não está ativo em produção/)).toBeInTheDocument();
    expect(mocks.perfisIn).not.toHaveBeenCalled();
  });

  it('erro de consulta não vira estado vazio', async () => {
    mocks.grupos = { data: null, error: { message: 'permission denied' } };
    renderAba();
    expect(
      await screen.findByText('Não foi possível carregar grupos e papéis')
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum usuário sincronizado/)).not.toBeInTheDocument();
  });
});
