/**
 * webauthn-challenges.ts — guarda e consumo dos desafios WebAuthn em
 * `webauthn_challenges` (tabela server-only: só a service_role escreve).
 *
 * O desafio vale CHALLENGE_TTL_MS e é de uso único: `consumirChallenge`
 * apaga a linha com `DELETE ... RETURNING`, então um segundo envio do mesmo
 * desafio (replay) não encontra nada.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  type ChallengeArmazenado,
  type MotivoChallengeRecusado,
  type TipoChallenge,
  expiracaoChallenge,
  validarChallengeConsumido,
} from './webauthn-regras.ts';

/** Apaga desafios vencidos (de qualquer usuário) — higiene a cada emissão. */
export async function limparChallengesVencidos(admin: SupabaseClient, agora: Date): Promise<void> {
  const { error } = await admin
    .from('webauthn_challenges')
    .delete()
    .lt('expires_at', agora.toISOString());
  if (error) console.warn('[webauthn] falha ao limpar desafios vencidos:', error.message);
}

export async function guardarChallenge(
  admin: SupabaseClient,
  params: { userId: string | null; challenge: string; tipo: TipoChallenge; agora: Date }
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await admin.from('webauthn_challenges').insert({
    user_id: params.userId,
    challenge: params.challenge,
    type: params.tipo,
    expires_at: expiracaoChallenge(params.agora).toISOString(),
  });
  return error ? { ok: false, erro: error.message } : { ok: true };
}

export async function consumirChallenge(
  admin: SupabaseClient,
  params: { userId: string | null; challenge: string; tipo: TipoChallenge; agora: Date }
): Promise<{ ok: true } | { ok: false; motivo: MotivoChallengeRecusado | 'erro_banco' }> {
  const consulta = admin
    .from('webauthn_challenges')
    .delete()
    .eq('type', params.tipo)
    .eq('challenge', params.challenge);
  // Sem usuário = desafio do login, emitido antes de existir sessão.
  const doDono =
    params.userId === null ? consulta.is('user_id', null) : consulta.eq('user_id', params.userId);
  const { data, error } = await doDono.select('user_id, type, challenge, expires_at');
  if (error) {
    console.error('[webauthn] falha ao consumir desafio:', error.message);
    return { ok: false, motivo: 'erro_banco' };
  }
  const registro = (data?.[0] ?? null) as ChallengeArmazenado | null;
  return validarChallengeConsumido(
    registro,
    { tipo: params.tipo, userId: params.userId },
    params.agora
  );
}
