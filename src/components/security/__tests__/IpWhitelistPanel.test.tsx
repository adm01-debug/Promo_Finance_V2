/**
 * `ip_whitelist` não tinha tela. Cobre lista, vazio, erro, criação com payload
 * validado, toggle, exclusão com confirmação, 0 linhas por RLS tratado como erro
 * e o gate de papel (só admin edita; os demais só leem).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IpWhitelistPanel } from '../IpWhitelistPanel';

type Resp = { data: unknown; error: { message: string } | null };

const mocks = vi.hoisted(() => ({
  isAdminGlobal: true,
  selecao: { data: [], error: null } as Resp,
  mutacao: { data: [{ id: '1' }], error: null } as Resp,
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  del: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => Promise.resolve(mocks.selecao) }),
      insert: (payload: unknown) => {
        mocks.insert(payload);
        return { select: () => Promise.resolve(mocks.mutacao) };
      },
      update: (payload: unknown) => {
        mocks.update(payload);
        return {
          eq: (col: string, val: string) => {
            mocks.eq(col, val);
            return { select: () => Promise.resolve(mocks.mutacao) };
          },
        };
      },
      delete: () => {
        mocks.del();
        return {
          eq: (col: string, val: string) => {
            mocks.eq(col, val);
            return { select: () => Promise.resolve(mocks.mutacao) };
          },
        };
      },
    }),
  },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ isAdminGlobal: mocks.isAdminGlobal, user: { id: 'user-1' } }),
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

const linha = (over: Partial<Record<string, unknown>> = {}) => ({
  id: '1',
  ip_address: '203.0.113.10',
  cidr_range: '203.0.113.0/24',
  description: 'Escritório SP',
  is_active: true,
  created_at: '2026-12-01T10:00:00Z',
  ...over,
});

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <IpWhitelistPanel />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isAdminGlobal = true;
  mocks.selecao = { data: [linha()], error: null };
  mocks.mutacao = { data: [{ id: '1' }], error: null };
});

describe('IpWhitelistPanel', () => {
  it('lista IP, CIDR, descrição e avisa que a lista é só cadastro', async () => {
    renderizar();
    expect(await screen.findByText('203.0.113.10')).toBeTruthy();
    expect(screen.getByText('203.0.113.0/24')).toBeTruthy();
    expect(screen.getByText('Escritório SP')).toBeTruthy();
    expect(screen.getByText(/apenas cadastro e administração/)).toBeTruthy();
  });

  it('mostra estado vazio', async () => {
    mocks.selecao = { data: [], error: null };
    renderizar();
    expect(await screen.findByText('Nenhum IP cadastrado')).toBeTruthy();
  });

  it('mostra erro de carregamento', async () => {
    mocks.selecao = { data: null, error: { message: 'boom' } };
    renderizar();
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('valida o formulário e não envia IP inválido', async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText('203.0.113.10');
    await user.click(screen.getByRole('button', { name: /Adicionar IP/ }));
    await user.type(screen.getByLabelText('Endereço IP'), '999.1.1.1');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText(/IP inválido/)).toBeTruthy();
    expect(screen.getByText('Informe uma descrição')).toBeTruthy();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('cria com payload normalizado e quem adicionou', async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByText('203.0.113.10');
    await user.click(screen.getByRole('button', { name: /Adicionar IP/ }));
    await user.type(screen.getByLabelText('Endereço IP'), '198.51.100.7');
    await user.type(screen.getByLabelText('Descrição'), 'Filial RJ');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    await waitFor(() =>
      expect(mocks.insert).toHaveBeenCalledWith({
        ip_address: '198.51.100.7',
        cidr_range: null,
        description: 'Filial RJ',
        is_active: true,
        added_by: 'user-1',
      })
    );
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('IP adicionado à lista'));
  });

  it('alterna is_active com update filtrado por id', async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole('switch', { name: 'Ativar 203.0.113.10' }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ is_active: false }));
    expect(mocks.eq).toHaveBeenCalledWith('id', '1');
  });

  it('exclui só depois de confirmar', async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole('button', { name: 'Excluir 203.0.113.10' }));
    expect(mocks.del).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(mocks.del).toHaveBeenCalledTimes(1));
    expect(mocks.eq).toHaveBeenCalledWith('id', '1');
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('IP excluído da lista'));
  });

  it('trata 0 linhas afetadas (RLS) como erro, sem anunciar sucesso', async () => {
    mocks.mutacao = { data: [], error: null };
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole('switch', { name: 'Ativar 203.0.113.10' }));
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('Sem permissão'))
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('não-admin só lê: sem adicionar, toggle nem excluir', async () => {
    mocks.isAdminGlobal = false;
    renderizar();
    expect(await screen.findByText('203.0.113.10')).toBeTruthy();
    expect(screen.getByText('Ativo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Adicionar IP/ })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: /Excluir/ })).toBeNull();
    expect(screen.getByText(/Somente leitura/)).toBeTruthy();
  });
});
