/**
 * Etapa 192: /usuarios lia o papel cru do banco com cast (`r.role as AppRole`).
 * O enum app_role tem 8 rótulos; para manager/operator/viewer/contador o
 * cast passava mentindo e `roleConfig[...]` virava undefined — o `.color`
 * lançava TypeError e, sem ErrorBoundary de rota, a página inteira sumia
 * justamente para o admin que precisava corrigir o papel.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

const perfis = [
  {
    id: 'u1',
    email: 'a@x.com',
    full_name: 'Manager Legado',
    avatar_url: null,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'u2',
    email: 'b@x.com',
    full_name: 'Contador Legado',
    avatar_url: null,
    created_at: '2026-01-02T00:00:00Z',
  },
  {
    id: 'u3',
    email: 'c@x.com',
    full_name: 'Papel Desconhecido',
    avatar_url: null,
    created_at: '2026-01-03T00:00:00Z',
  },
];

const papeis = [
  { user_id: 'u1', role: 'manager' },
  { user_id: 'u2', role: 'contador' },
  { user_id: 'u3', role: 'papel_inexistente' },
];

vi.mock('@/integrations/supabase/client', () => {
  const tabela = (nome: string) => {
    const resposta =
      nome === 'profiles'
        ? { data: perfis, error: null }
        : nome === 'user_roles'
          ? { data: papeis, error: null }
          : { data: [], error: null };
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'eq', 'in']) builder[m] = () => builder;
    builder.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
      Promise.resolve(resposta).then(ok, fail);
    return builder;
  };
  return { supabase: { from: tabela } };
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'admin-1' } }),
}));

import Usuarios from '../Usuarios';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Usuarios />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Usuarios · papel legado do enum app_role', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renderiza a tabela com papéis legados sem lançar', async () => {
    renderizar();
    expect(await screen.findByText('Manager Legado')).toBeInTheDocument();
    expect(screen.getByText('Contador Legado')).toBeInTheDocument();
    expect(screen.getByText('Papel Desconhecido')).toBeInTheDocument();
  });

  it('colapsa manager e contador no badge Financeiro', async () => {
    renderizar();
    await screen.findByText('Manager Legado');
    // 'Financeiro' também aparece no cartão de estatística e nas opções do
    // Select; o badge carrega a classe de cor do roleConfig.
    const badges = Array.from(document.querySelectorAll('td span')).filter(
      (el) => el.textContent?.trim() === 'Financeiro'
    );
    expect(badges).toHaveLength(2);
  });

  it('papel fora de qualquer alias recebe o badge Sem perfil', async () => {
    renderizar();
    await screen.findByText('Papel Desconhecido');
    expect(screen.getByText('Sem perfil')).toBeInTheDocument();
  });
});
