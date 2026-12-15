/**
 * Países bloqueados (geo_blocks): lista, criação, edição e remoção com
 * confirmação para admin; somente leitura para os demais papéis.
 */
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Chamada = { op: string; tabela: string; args?: unknown; eq?: unknown[] };

const { mockFrom, auth, chamadas, linhas } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  auth: { user: { id: 'u-1' }, isAdmin: true },
  chamadas: [] as { op: string; tabela: string; args?: unknown; eq?: unknown[] }[],
  linhas: { dados: [] as unknown[], erro: null as null | { code?: string } },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

import { toast } from 'sonner';
import { GeoBlocksSection } from '../security/GeoBlocksSection';
import { nomePais } from '@/hooks/useGeoBlocks';

function cadeia(tabela: string) {
  let atual: Chamada = { op: 'select', tabela };
  const registrar = (op: string, args?: unknown) => {
    atual = { op, tabela, args };
    chamadas.push(atual);
  };
  const c: Record<string, unknown> = {};
  c.select = vi.fn(() => c);
  c.order = vi.fn(() => c);
  c.insert = vi.fn((args: unknown) => {
    registrar('insert', args);
    return c;
  });
  c.update = vi.fn((args: unknown) => {
    registrar('update', args);
    return c;
  });
  c.delete = vi.fn(() => {
    registrar('delete');
    return c;
  });
  c.eq = vi.fn((...a: unknown[]) => {
    atual.eq = a;
    return c;
  });
  c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
    Promise.resolve(
      atual.op === 'select'
        ? { data: linhas.dados, error: null }
        : { data: null, error: linhas.erro }
    ).then(ok, ko);
  return c;
}

const base = {
  blocked_by: null,
  created_at: '2026-01-10T12:00:00Z',
  updated_at: '2026-01-10T12:00:00Z',
  expires_at: null,
};
const KP = {
  ...base,
  id: 'g-1',
  country_code: 'KP',
  country_name: 'Coreia do Norte',
  block_type: 'full',
  reason: 'Sanções',
  is_blocked: true,
};
const IR = {
  ...base,
  id: 'g-2',
  country_code: 'IR',
  country_name: 'Irã',
  block_type: 'login_only',
  reason: null,
  is_blocked: true,
};

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  chamadas.length = 0;
  linhas.dados = [KP, IR];
  linhas.erro = null;
  auth.isAdmin = true;
  mockFrom.mockImplementation((t: string) => cadeia(t));
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe('GeoBlocksSection', () => {
  it('nomePais resolve código ISO e rejeita inválido', () => {
    expect(nomePais('KP')).toBe('Coreia do Norte');
    expect(nomePais('ZZ')).toBeNull();
    expect(nomePais('K')).toBeNull();
  });

  it('lista bloqueios com tipo, motivo e expiração', async () => {
    render(<GeoBlocksSection />, { wrapper });
    expect(await screen.findByText('Coreia do Norte')).toBeInTheDocument();
    expect(screen.getByText('Irã')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('Somente login')).toBeInTheDocument();
    expect(screen.getByText('Sanções')).toBeInTheDocument();
    expect(screen.getAllByText(/Sem expiração/)).toHaveLength(2);
    expect(mockFrom).toHaveBeenCalledWith('geo_blocks');
  });

  it('estado vazio', async () => {
    linhas.dados = [];
    render(<GeoBlocksSection />, { wrapper });
    expect(await screen.findByText('Nenhum país bloqueado')).toBeInTheDocument();
  });

  it('busca filtra a lista', async () => {
    render(<GeoBlocksSection />, { wrapper });
    await screen.findByText('Irã');
    fireEvent.change(screen.getByLabelText('Buscar bloqueios'), { target: { value: 'sanç' } });
    expect(screen.queryByText('Irã')).not.toBeInTheDocument();
    expect(screen.getByText('Coreia do Norte')).toBeInTheDocument();
  });

  it('não-admin só lê: sem botões de escrita', async () => {
    auth.isAdmin = false;
    render(<GeoBlocksSection />, { wrapper });
    await screen.findByText('Coreia do Norte');
    expect(screen.queryByRole('button', { name: /Bloquear País/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar bloqueio/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remover bloqueio/ })).not.toBeInTheDocument();
  });

  it('admin cria bloqueio com nome resolvido, motivo e blocked_by', async () => {
    linhas.dados = [];
    render(<GeoBlocksSection />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: /Bloquear País/ }));
    const dialogo = screen.getByRole('dialog');
    const salvar = within(dialogo).getByRole('button', { name: 'Salvar' });
    expect(salvar).toBeDisabled();

    fireEvent.change(within(dialogo).getByLabelText('País (código ISO)'), {
      target: { value: 'kp' },
    });
    fireEvent.change(within(dialogo).getByLabelText('Motivo'), { target: { value: ' Sanções ' } });
    expect(within(dialogo).getByText('Coreia do Norte')).toBeInTheDocument();
    expect(salvar).toBeEnabled();
    fireEvent.click(salvar);

    await waitFor(() => expect(chamadas).toHaveLength(1));
    expect(chamadas[0]).toMatchObject({
      op: 'insert',
      tabela: 'geo_blocks',
      args: {
        country_code: 'KP',
        country_name: 'Coreia do Norte',
        block_type: 'full',
        reason: 'Sanções',
        expires_at: null,
        is_blocked: true,
        blocked_by: 'u-1',
      },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('código de país inválido não habilita salvar', async () => {
    render(<GeoBlocksSection />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: /Bloquear País/ }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('País (código ISO)'), {
      target: { value: 'ZZ' },
    });
    expect(within(dialogo).getByText('Código de país inválido')).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('país duplicado mostra erro claro', async () => {
    linhas.erro = { code: '23505' };
    render(<GeoBlocksSection />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: /Bloquear País/ }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('País (código ISO)'), {
      target: { value: 'KP' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Este país já está na lista de bloqueios')
    );
  });

  it('admin edita: código travado e update por id', async () => {
    render(<GeoBlocksSection />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar bloqueio de Irã' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByLabelText('País (código ISO)')).toBeDisabled();
    fireEvent.change(within(dialogo).getByLabelText('Motivo'), { target: { value: 'Revisão' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(chamadas).toHaveLength(1));
    expect(chamadas[0]).toMatchObject({
      op: 'update',
      args: { country_code: 'IR', block_type: 'login_only', reason: 'Revisão' },
      eq: ['id', 'g-2'],
    });
  });

  it('remover só dispara o DELETE após confirmar', async () => {
    render(<GeoBlocksSection />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: 'Remover bloqueio de Irã' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Remover o bloqueio de Irã?');
    expect(chamadas).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(chamadas).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Remover bloqueio de Irã' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(chamadas).toHaveLength(1));
    expect(chamadas[0]).toMatchObject({ op: 'delete', tabela: 'geo_blocks', eq: ['id', 'g-2'] });
  });
});
