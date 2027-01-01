import { describe, it, expect, vi, beforeEach } from 'vitest';

const { invoke, setSession, signInWithPassword } = vi.hoisted(() => ({
  invoke: vi.fn(),
  setSession: vi.fn(),
  signInWithPassword: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke }, auth: { setSession, signInWithPassword } },
}));

import { entrar } from '../entrar';

const recusada = (status: number, corpo: unknown) => ({
  data: null,
  error: { context: new Response(JSON.stringify(corpo), { status }) },
});

describe('entrar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setSession.mockResolvedValue({ error: null });
    signInWithPassword.mockResolvedValue({ error: null });
  });

  it('senha certa: abre a sessão que o servidor devolveu', async () => {
    const sessao = { access_token: 'a', refresh_token: 'r' };
    invoke.mockResolvedValue({ data: sessao, error: null });
    expect(await entrar('a@b.c', 'x')).toBeNull();
    expect(setSession).toHaveBeenCalledWith(sessao);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('senha errada e espera: mostra a recusa e não tenta por fora', async () => {
    invoke.mockResolvedValueOnce(
      recusada(401, { code: 'UNAUTHORIZED', message: 'Email ou senha incorretos' })
    );
    expect(await entrar('a@b.c', 'x')).toEqual({
      mensagem: 'Email ou senha incorretos',
      emEspera: false,
    });
    invoke.mockResolvedValueOnce(
      recusada(429, {
        code: 'RATE_LIMITED',
        message: 'Tente de novo em 1 minuto.',
        espera_segundos: 60,
      })
    );
    expect(await entrar('a@b.c', 'x')).toEqual({
      mensagem: 'Tente de novo em 1 minuto.',
      emEspera: true,
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['função fora do ar', { data: null, error: new Error('sem rede') }],
    ['função não publicada', recusada(404, { code: 'NOT_FOUND', message: 'x' })],
    ['erro interno', recusada(500, {})],
    ['recusa do gateway', recusada(401, { message: 'Invalid JWT' })],
  ])('%s: o login segue pelo caminho direto', async (_nome, resposta) => {
    invoke.mockResolvedValue(resposta);
    expect(await entrar('a@b.c', 'x')).toBeNull();
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.c', password: 'x' });
  });
});
