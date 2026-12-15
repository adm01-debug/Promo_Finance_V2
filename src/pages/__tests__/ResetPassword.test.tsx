/**
 * E-034 — fluxo de redefinição de senha: só sessão vinda do link de e-mail,
 * erro do link exibido, `same_password` por `error.code`, timer limpo e regra
 * de caractere especial igual à do indicador de força.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type Metodo = { method: string; timestamp: number };

const mocks = vi.hoisted(() => ({
  session: null as unknown,
  metodos: [] as Metodo[],
  ouvinte: null as null | ((event: string) => void),
  updateUser: vi.fn(),
  rpc: vi.fn(),
  signOut: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: (event: string) => void) => {
        mocks.ouvinte = cb;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
      getSession: () => Promise.resolve({ data: { session: mocks.session } }),
      mfa: {
        getAuthenticatorAssuranceLevel: () =>
          Promise.resolve({ data: { currentAuthenticationMethods: mocks.metodos }, error: null }),
      },
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
    },
    rpc: (...args: unknown[]) => mocks.rpc(...args),
  },
}));

import ResetPassword from '../ResetPassword';

const agora = () => Math.floor(Date.now() / 1000);

function renderPagina() {
  return render(
    <MemoryRouter>
      <ResetPassword />
    </MemoryRouter>
  );
}

function preencher(senha: string) {
  fireEvent.change(screen.getByLabelText('Nova Senha'), { target: { value: senha } });
  fireEvent.change(screen.getByLabelText('Confirmar Nova Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: /Redefinir Senha/ }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session = null;
  mocks.metodos = [];
  mocks.ouvinte = null;
  mocks.rpc.mockResolvedValue({ data: [], error: null });
  window.history.replaceState(null, '', '/reset-password');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ResetPassword (E-034)', () => {
  it('usuário logado por senha (sem link de recuperação) vê "Link Inválido"', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'password', timestamp: agora() }];
    renderPagina();

    expect(await screen.findByText('Link Inválido ou Expirado')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nova Senha')).not.toBeInTheDocument();
  });

  it.each(['magiclink', 'otp'])(
    'sessão recente com amr %s (ex.: login SSO por magic link) vê "Link Inválido"',
    async (metodo) => {
      mocks.session = { user: { id: 'u1' } };
      mocks.metodos = [{ method: metodo, timestamp: agora() - 30 }];
      renderPagina();

      expect(await screen.findByText('Link Inválido ou Expirado')).toBeInTheDocument();
      expect(screen.queryByLabelText('Nova Senha')).not.toBeInTheDocument();
    }
  );

  it('evento PASSWORD_RECOVERY libera o formulário', async () => {
    renderPagina();
    await screen.findByText('Link Inválido ou Expirado');

    act(() => mocks.ouvinte?.('PASSWORD_RECOVERY'));
    expect(await screen.findByLabelText('Nova Senha')).toBeInTheDocument();
  });

  it('sessão recém-aberta pelo link (PKCE, amr recovery) libera o formulário', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() - 30 }];
    renderPagina();

    expect(await screen.findByLabelText('Nova Senha')).toBeInTheDocument();
  });

  it('mostra o error_description vindo do link expirado', async () => {
    window.history.replaceState(
      null,
      '',
      '/reset-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
    );
    renderPagina();

    expect(await screen.findByTestId('reset-link-error')).toHaveTextContent(
      'Email link is invalid or has expired'
    );
  });

  it('auditoria: token já usado/substituído após o início da sessão bloqueia com mensagem clara', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() - 60 }];
    mocks.rpc.mockResolvedValue({
      data: [
        {
          valido: false,
          usado_em: new Date().toISOString(),
          expira_em: new Date(Date.now() + 3_600_000).toISOString(),
          emitido_em: new Date(Date.now() - 120_000).toISOString(),
        },
      ],
      error: null,
    });
    renderPagina();

    expect(await screen.findByText('Link já utilizado')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nova Senha')).not.toBeInTheDocument();
  });

  it('auditoria: token usado ANTES da sessão é de outro link e não trava o formulário', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() - 30 }];
    mocks.rpc.mockResolvedValue({
      data: [
        {
          valido: false,
          usado_em: new Date(Date.now() - 3_600_000).toISOString(),
          expira_em: new Date(Date.now() - 1_800_000).toISOString(),
          emitido_em: new Date(Date.now() - 7_200_000).toISOString(),
        },
      ],
      error: null,
    });
    renderPagina();

    expect(await screen.findByLabelText('Nova Senha')).toBeInTheDocument();
  });

  it('registra o uso único na auditoria depois de trocar a senha', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() }];
    mocks.updateUser.mockResolvedValue({ error: null });
    renderPagina();
    await screen.findByLabelText('Nova Senha');

    preencher('Senha_Forte1');
    await waitFor(() =>
      expect(mocks.rpc).toHaveBeenCalledWith('consumir_token_reset_senha', undefined)
    );
  });

  it('same_password é detectado por error.code', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() }];
    mocks.updateUser.mockResolvedValue({
      error: { code: 'same_password', message: 'New password should be different' },
    });
    renderPagina();
    await screen.findByLabelText('Nova Senha');

    preencher('Senha_Forte1');
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        'A nova senha não pode ser igual à senha anterior'
      )
    );
  });

  it('aceita _ - + como caractere especial (mesma regra do indicador)', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() }];
    mocks.updateUser.mockResolvedValue({ error: null });
    renderPagina();
    await screen.findByLabelText('Nova Senha');

    preencher('Senha_Forte1');
    await waitFor(() =>
      expect(mocks.updateUser).toHaveBeenCalledWith({ password: 'Senha_Forte1' })
    );
    expect(screen.queryByText(/caractere especial$/)).toBeNull();
  });

  it('desmontar antes dos 3 s cancela o signOut agendado', async () => {
    mocks.session = { user: { id: 'u1' } };
    mocks.metodos = [{ method: 'recovery', timestamp: agora() }];
    mocks.updateUser.mockResolvedValue({ error: null });
    const { unmount } = renderPagina();
    await screen.findByLabelText('Nova Senha');

    vi.useFakeTimers({ shouldAdvanceTime: true });
    preencher('Senha-Forte1');
    await waitFor(() => expect(screen.getByText('Senha Redefinida!')).toBeInTheDocument());
    unmount();
    vi.advanceTimersByTime(5000);

    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
