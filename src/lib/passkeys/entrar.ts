import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { invokeEdge } from '@/lib/edge-function-error';
import {
  type OpcoesAutenticacaoJSON,
  credencialAutenticacaoParaJson,
  opcoesAutenticacaoParaNavegador,
  webauthnSuportado,
} from './regras';

/** O aparelho tem Face ID, Touch ID, Windows Hello ou equivalente? */
export async function biometriaDisponivel(): Promise<boolean> {
  if (!webauthnSuportado()) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Entra com a passkey, sem senha: a edge `webauthn-login` confere a assinatura
 * e devolve um token de uso único, trocado aqui pela sessão. Ainda não há
 * sessão, então um 401 não pode disparar o logout automático.
 */
export async function entrarComPasskey(): Promise<User> {
  const opcoesEdge = { signOutOn401: false, silent: true };
  const { opcoes } = await invokeEdge<{ opcoes: OpcoesAutenticacaoJSON }>(
    'webauthn-login',
    { acao: 'opcoes' },
    opcoesEdge
  );
  const credencial = await navigator.credentials.get({
    publicKey: opcoesAutenticacaoParaNavegador(opcoes),
  });
  if (!credencial) throw new Error('O dispositivo não devolveu a passkey.');
  const { token_hash } = await invokeEdge<{ token_hash: string }>(
    'webauthn-login',
    {
      acao: 'verificar',
      resposta: credencialAutenticacaoParaJson(credencial as PublicKeyCredential),
    },
    opcoesEdge
  );
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type: 'magiclink' });
  if (error) throw error;
  if (!data.user) throw new Error('Não foi possível abrir a sessão.');
  return data.user;
}
