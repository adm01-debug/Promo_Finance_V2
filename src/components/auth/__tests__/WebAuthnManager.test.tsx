import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  lista: { data: [] as unknown[], isLoading: false, isError: false, refetch: vi.fn() },
  cadastrar: vi.fn(),
  renomear: vi.fn(),
  remover: vi.fn(),
  testar: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/hooks/usePasskeys', () => ({
  usePasskeys: () => ({
    lista: mocks.lista,
    cadastrar: { mutateAsync: mocks.cadastrar, isPending: false },
    renomear: { mutateAsync: mocks.renomear, isPending: false },
    remover: { mutateAsync: mocks.remover, isPending: false },
    testar: { mutateAsync: mocks.testar, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: mocks.toast }));

import { WebAuthnManager } from '../WebAuthnManager';

const PASSKEY = {
  id: 'p-1',
  credential_id: 'c-1',
  friendly_name: 'iPhone 15',
  device_type: 'multiDevice',
  backed_up: true,
  transports: ['internal'],
  counter: 2,
  created_at: '2026-12-01T10:00:00Z',
  last_used_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lista = { data: [PASSKEY], isLoading: false, isError: false, refetch: vi.fn() };
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: {} });
  Object.defineProperty(window, 'PublicKeyCredential', {
    configurable: true,
    value: function () {},
  });
});

describe('WebAuthnManager', () => {
  it('lista a passkey com tipo e "nunca usada"', () => {
    render(<WebAuthnManager />);
    expect(screen.getByText('iPhone 15')).toBeInTheDocument();
    expect(screen.getByText(/Sincronizada na nuvem/)).toBeInTheDocument();
    expect(screen.getByText(/nunca usada/)).toBeInTheDocument();
  });

  it('sem passkeys: mostra o estado vazio e desabilita o teste', () => {
    mocks.lista = { data: [], isLoading: false, isError: false, refetch: vi.fn() };
    render(<WebAuthnManager />);
    expect(screen.getByText('Nenhuma passkey cadastrada.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Testar/ })).toBeDisabled();
  });

  it('erro de leitura mostra alerta com nova tentativa (e não a lista vazia)', () => {
    mocks.lista = { data: [], isLoading: false, isError: true, refetch: vi.fn() };
    render(<WebAuthnManager />);
    expect(screen.getByText(/Não foi possível carregar suas passkeys/)).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma passkey cadastrada.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(mocks.lista.refetch).toHaveBeenCalled();
  });

  it('cadastrar: exige nome e dispara o cadastro com o nome informado', async () => {
    mocks.cadastrar.mockResolvedValue({});
    render(<WebAuthnManager />);
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Dispositivo/ }));
    const cadastrar = screen.getByRole('button', { name: 'Cadastrar' });
    expect(cadastrar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nome da passkey'), { target: { value: 'Notebook' } });
    expect(cadastrar).toBeEnabled();
    fireEvent.click(cadastrar);
    await waitFor(() => expect(mocks.cadastrar).toHaveBeenCalledWith('Notebook'));
    await waitFor(() => expect(mocks.toast.success).toHaveBeenCalled());
  });

  it('cadastrar: erro do navegador/servidor vira toast traduzido e mantém o diálogo', async () => {
    mocks.cadastrar.mockRejectedValue(new DOMException('x', 'NotAllowedError'));
    render(<WebAuthnManager />);
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Dispositivo/ }));
    fireEvent.change(screen.getByLabelText('Nome da passkey'), { target: { value: 'Notebook' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(expect.stringMatching(/cancelada/))
    );
    expect(screen.getByLabelText('Nome da passkey')).toBeInTheDocument();
  });

  it('renomear: envia id e novo nome', async () => {
    mocks.renomear.mockResolvedValue(undefined);
    render(<WebAuthnManager />);
    fireEvent.click(screen.getByRole('button', { name: 'Renomear passkey iPhone 15' }));
    const campo = screen.getByLabelText('Novo nome da passkey');
    expect(campo).toHaveValue('iPhone 15');
    fireEvent.change(campo, { target: { value: 'iPhone da diretoria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(mocks.renomear).toHaveBeenCalledWith({ id: 'p-1', nome: 'iPhone da diretoria' })
    );
  });

  it('testar: aciona a verificação no servidor', async () => {
    mocks.testar.mockResolvedValue({ verificado: true });
    render(<WebAuthnManager />);
    fireEvent.click(screen.getByRole('button', { name: /Testar/ }));
    await waitFor(() => expect(mocks.testar).toHaveBeenCalled());
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith('Passkey confirmada pelo servidor')
    );
  });

  it('navegador sem WebAuthn: avisa e bloqueia o cadastro', () => {
    Reflect.deleteProperty(window, 'PublicKeyCredential');
    render(<WebAuthnManager />);
    expect(screen.getByText(/não suporta passkeys/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Adicionar Dispositivo/ })).toBeDisabled();
  });
});
