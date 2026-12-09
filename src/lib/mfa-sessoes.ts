import { invokeEdge } from '@/lib/edge-function-error';
import { logger } from '@/lib/logger';

/**
 * Registra em `mfa_sessions` (via Edge Function `mfa-sessoes`) a verificação
 * TOTP que o usuário acabou de concluir. O servidor confere aal2 e o fator; aqui
 * a falha nunca derruba o login — o MFA já foi validado pelo Supabase Auth, o
 * registro é só o histórico consultável em Segurança.
 */
export async function registrarSessaoMfa(factorId: string): Promise<boolean> {
  try {
    await invokeEdge(
      'mfa-sessoes',
      { acao: 'registrar', factor_id: factorId },
      {
        silent: true,
        signOutOn401: false,
      }
    );
    return true;
  } catch (erro: unknown) {
    logger.warn('[mfa] não foi possível registrar a sessão MFA:', erro);
    return false;
  }
}
