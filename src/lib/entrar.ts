import { supabase } from '@/integrations/supabase/client';

export interface RecusaDeEntrada {
  mensagem: string;
  /** A conta está em espera neste endereço por senha errada. */
  emEspera: boolean;
}

const recusa = (mensagem: string, emEspera = false): RecusaDeEntrada => ({ mensagem, emEspera });

/**
 * Login por e-mail e senha. A função `entrar` confere a senha no servidor e é ela que conta
 * o erro; o navegador não conta nada. Se ela não responder, o login segue pelo caminho
 * direto: a contagem nunca pode impedir alguém de trabalhar.
 *
 * Devolve nulo quando entrou.
 */
export async function entrar(email: string, password: string): Promise<RecusaDeEntrada | null> {
  const { data, error } = await supabase.functions.invoke<{
    access_token: string;
    refresh_token: string;
  }>('entrar', { body: { email, password } });

  if (!error && data?.access_token) {
    const { error: erroSessao } = await supabase.auth.setSession(data);
    return erroSessao ? recusa(erroSessao.message) : null;
  }

  const resposta = (error as { context?: unknown } | null)?.context;
  if (resposta instanceof Response && [401, 403, 429].includes(resposta.status)) {
    const corpo = (await resposta.json().catch(() => null)) as {
      code?: string;
      message?: string;
      espera_segundos?: number;
    } | null;
    // `code` só vem da nossa função; recusa do gateway segue pelo caminho direto.
    if (corpo?.code && corpo.message) {
      return recusa(corpo.message, (corpo.espera_segundos ?? 0) > 0);
    }
  }

  const { error: erroDireto } = await supabase.auth.signInWithPassword({ email, password });
  if (!erroDireto) return null;
  if (erroDireto.message.includes('Invalid login credentials')) {
    return recusa('Email ou senha incorretos');
  }
  if (erroDireto.message.includes('Email not confirmed')) {
    return recusa('Email não confirmado. Verifique sua caixa de entrada.');
  }
  return recusa(erroDireto.message);
}
