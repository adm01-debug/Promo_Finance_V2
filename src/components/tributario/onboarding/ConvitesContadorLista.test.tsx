import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  role: 'admin' as string | null,
  consulta: {
    data: [] as unknown[] | undefined,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  mutate: vi.fn(),
  isPending: false,
  habilitado: undefined as boolean | undefined,
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mocks.role }) }));
vi.mock('@/hooks/useConvitesContador', () => ({
  useConvitesContador: (_id: string, habilitado: boolean) => {
    mocks.habilitado = habilitado;
    return mocks.consulta;
  },
  useRevogarConviteContador: () => ({ mutate: mocks.mutate, isPending: mocks.isPending }),
}));
vi.mock('sonner', () => ({ toast: mocks.toast }));

import { ConvitesContadorLista } from './ConvitesContadorLista';

const futuro = new Date(Date.now() + 10 * 86400000).toISOString();
const passado = new Date(Date.now() - 10 * 86400000).toISOString();
const base = { empresa_id: 'e1', status: 'pendente', created_at: passado };

const convites = [
  {
    ...base,
    id: '1',
    email: 'pend@x.com',
    nome: 'Pendente',
    expires_at: futuro,
    accepted_at: null,
    revoked_at: null,
  },
  {
    ...base,
    id: '2',
    email: 'ace@x.com',
    nome: null,
    expires_at: futuro,
    accepted_at: passado,
    revoked_at: null,
  },
  {
    ...base,
    id: '3',
    email: 'exp@x.com',
    nome: null,
    expires_at: passado,
    accepted_at: null,
    revoked_at: null,
  },
  {
    ...base,
    id: '4',
    email: 'rev@x.com',
    nome: null,
    expires_at: futuro,
    accepted_at: null,
    revoked_at: passado,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = 'admin';
  mocks.isPending = false;
  mocks.consulta = {
    data: convites,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
});

describe('ConvitesContadorLista', () => {
  it('lista convites com status derivado e Revogar só para pendente/aceito', () => {
    render(<ConvitesContadorLista empresaId="e1" />);
    expect(screen.getByText('pend@x.com')).toBeInTheDocument();
    expect(screen.getByText('Pendente', { selector: 'div' })).toBeInTheDocument();
    expect(screen.getByText('Aceito')).toBeInTheDocument();
    expect(screen.getByText('Expirado')).toBeInTheDocument();
    expect(screen.getByText('Revogado')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Revogar/ })).toHaveLength(2);
  });

  it('estado vazio', () => {
    mocks.consulta = { ...mocks.consulta, data: [] };
    render(<ConvitesContadorLista empresaId="e1" />);
    expect(screen.getByText('Nenhum convite enviado ainda.')).toBeInTheDocument();
  });

  it('estado de erro não vira lista vazia', () => {
    mocks.consulta = {
      ...mocks.consulta,
      data: undefined,
      isError: true,
      error: new Error('falhou'),
    };
    render(<ConvitesContadorLista empresaId="e1" />);
    expect(screen.getByText('Não foi possível carregar os convites')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum convite enviado ainda.')).not.toBeInTheDocument();
  });

  it('revogar pede confirmação e só então chama a mutação', async () => {
    render(<ConvitesContadorLista empresaId="e1" />);
    fireEvent.click(screen.getAllByRole('button', { name: /Revogar/ })[0]);
    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(await screen.findByText('Revogar convite?')).toBeInTheDocument();
    const confirmar = screen.getAllByRole('button', { name: 'Revogar' }).at(-1) as HTMLElement;
    fireEvent.click(confirmar);
    expect(mocks.mutate).toHaveBeenCalledWith('1', expect.any(Object));
    const opcoes = mocks.mutate.mock.calls[0][1] as {
      onSuccess: () => void;
      onError: (e: Error) => void;
    };
    opcoes.onSuccess();
    opcoes.onError(new Error('x'));
    expect(mocks.toast.success).toHaveBeenCalledWith('Convite revogado');
    expect(mocks.toast.error).toHaveBeenCalledWith('x');
  });

  it('cancelar não revoga', async () => {
    render(<ConvitesContadorLista empresaId="e1" />);
    fireEvent.click(screen.getAllByRole('button', { name: /Revogar/ })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByText('Revogar convite?')).not.toBeInTheDocument());
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it.each(['operacional', 'visualizador', null])(
    'papel %s: não renderiza nem consulta',
    (papel) => {
      mocks.role = papel;
      const { container } = render(<ConvitesContadorLista empresaId="e1" />);
      expect(container).toBeEmptyDOMElement();
      expect(mocks.habilitado).toBe(false);
    }
  );

  it('financeiro enxerga a lista', () => {
    mocks.role = 'financeiro';
    render(<ConvitesContadorLista empresaId="e1" />);
    expect(screen.getByText('Convites enviados')).toBeInTheDocument();
  });

  it('não exibe token em nenhum lugar', () => {
    render(<ConvitesContadorLista empresaId="e1" />);
    expect(screen.queryByText(/token/i)).not.toBeInTheDocument();
  });
});
