/**
 * Testes — MeuPerfil: telefone, foto e espelho no CRM
 *
 * `profiles.telefone` e `profiles.avatar_url` existem em produção e estavam
 * sempre nulos (0 de 3 perfis com telefone) porque a tela só editava o nome.
 * A edge function `sync-profile-to-bitrix` espelha exatamente esses dois
 * campos e devolvia `nothing_to_sync`. Estes testes cobrem: salvar os campos
 * novos, disparar o espelho e não derrubar o save quando a integração falha.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  single: vi.fn(),
  update: vi.fn(),
  updateUser: vi.fn(),
  eqUpdate: vi.fn(),
  invokeEdge: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  loggerWarn: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => mocks.toastSuccess(...a),
    error: (...a: unknown[]) => mocks.toastError(...a),
  },
}));
vi.mock('@/lib/logger', () => ({
  logger: { warn: mocks.loggerWarn, error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mocks.invokeEdge }));
// Objeto estável: `useAuth` do app vem de contexto, e um novo objeto a cada
// render reexecutaria o efeito de carga, apagando o que foi digitado.
const AUTH = { user: { id: 'user-1', email: 'ana@exemplo.com' }, role: 'financeiro' };
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => AUTH }));
vi.mock('@/components/auth/WebAuthnManager', () => ({ WebAuthnManager: () => null }));
vi.mock('@/components/profile/SsoProfileSyncBanner', () => ({ SsoProfileSyncBanner: () => null }));
vi.mock('@/components/profile/VerificacaoEmailCard', () => ({ VerificacaoEmailCard: () => null }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ single: () => mocks.single() }) }),
      update: (payload: unknown) => ({
        eq: (coluna: string, valor: string) => {
          mocks.update(payload, coluna, valor);
          return mocks.eqUpdate();
        },
      }),
    }),
    auth: { updateUser: mocks.updateUser },
  },
}));

import MeuPerfil from '../MeuPerfil';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.single.mockResolvedValue({
    data: { full_name: 'Ana', telefone: null, avatar_url: null },
    error: null,
  });
  mocks.eqUpdate.mockResolvedValue({ error: null });
  mocks.invokeEdge.mockResolvedValue({ ok: true });
});

/** O perfil é carregado por efeito; digitar antes disso é sobrescrito. */
async function esperarCarregar() {
  await waitFor(() => expect(screen.getByText('Ana')).toBeInTheDocument());
}

describe('MeuPerfil — telefone e espelho no CRM', () => {
  it('salva telefone e foto e manda os dois para o espelho no CRM', async () => {
    const user = userEvent.setup();
    render(<MeuPerfil />);

    await esperarCarregar();
    await user.type(screen.getByLabelText('Telefone'), '+55 11 99999-0000');
    await user.type(screen.getByLabelText(/URL da foto/i), 'https://cdn.exemplo.com/ana.png');
    await user.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toEqual({
      full_name: 'Ana',
      telefone: '+55 11 99999-0000',
      avatar_url: 'https://cdn.exemplo.com/ana.png',
    });

    await waitFor(() =>
      expect(mocks.invokeEdge).toHaveBeenCalledWith(
        'sync-profile-to-bitrix',
        { telefone: '+55 11 99999-0000', avatar_url: 'https://cdn.exemplo.com/ana.png' },
        { silent: true, signOutOn401: false }
      )
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Perfil atualizado!');
  });

  it('grava null quando os campos ficam em branco', async () => {
    const user = userEvent.setup();
    render(<MeuPerfil />);

    await esperarCarregar();
    await user.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    expect(mocks.update.mock.calls[0][0]).toEqual({
      full_name: 'Ana',
      telefone: null,
      avatar_url: null,
    });
  });

  it('mantém o perfil salvo quando a integração com o CRM falha', async () => {
    mocks.invokeEdge.mockRejectedValue(new Error('bitrix_not_configured'));
    const user = userEvent.setup();
    render(<MeuPerfil />);

    await esperarCarregar();
    await user.type(screen.getByLabelText('Telefone'), '11988887777');
    await user.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('Perfil atualizado!'));
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.loggerWarn).toHaveBeenCalled();
  });
});

describe('MeuPerfil — troca de senha', () => {
  it('exige a mesma senha forte do cadastro', async () => {
    mocks.updateUser.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    const { container } = render(<MeuPerfil />);
    await esperarCarregar();
    const campo = container.querySelector('input[type="password"]') as HTMLInputElement;
    const botao = screen.getByRole('button', { name: /Alterar Senha/i });

    await user.type(campo, 'abc123');
    await user.click(botao);
    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith('Senha deve ter no mínimo 8 caracteres');

    await user.clear(campo);
    await user.type(campo, 'Brinde#2026');
    await user.click(botao);
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ password: 'Brinde#2026' }));
  });
});
