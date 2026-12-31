/**
 * webauthn-regras.ts — regras puras de passkeys (WebAuthn) e de sessões MFA.
 *
 * Sem I/O e sem import: as Edge Functions `webauthn-registro`,
 * `webauthn-autenticacao` e `mfa-sessoes` aplicam estas regras sobre o que
 * leram do banco, e o vitest as exercita direto (src/lib/__tests__).
 *
 * Regras de negócio:
 *  - o desafio (challenge) expira em minutos e é de uso único;
 *  - o contador da passkey nunca regride (regressão = autenticador clonado);
 *  - o usuário tem no máximo MAX_PASSKEYS_POR_USUARIO passkeys;
 *  - a sessão MFA só é registrada para uma verificação aal2 recente, e vale
 *    MFA_SESSAO_TTL_HORAS.
 */

export type TipoChallenge = 'registration' | 'authentication';

/** Janela para o usuário concluir o gesto biométrico. */
export const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const MAX_PASSKEYS_POR_USUARIO = 10;
export const NOME_PASSKEY_MAX = 60;
export const NOME_PASSKEY_PADRAO = 'Passkey';
/** Duração da verificação MFA registrada em `mfa_sessions.expires_at`. */
export const MFA_SESSAO_TTL_HORAS = 8;
/** Idade máxima da verificação TOTP (claim `amr`) para ser registrada. */
export const MFA_VERIFICACAO_JANELA_MS = 5 * 60 * 1000;

export function expiracaoChallenge(agora: Date): Date {
  return new Date(agora.getTime() + CHALLENGE_TTL_MS);
}

export function expiracaoSessaoMfa(verificadoEm: Date): Date {
  return new Date(verificadoEm.getTime() + MFA_SESSAO_TTL_HORAS * 60 * 60 * 1000);
}

export interface ChallengeArmazenado {
  user_id: string | null;
  type: string;
  challenge: string;
  expires_at: string;
}

export type MotivoChallengeRecusado =
  'nao_encontrado' | 'tipo_incorreto' | 'usuario_incorreto' | 'expirado';

/**
 * Valida o registro de `webauthn_challenges` JÁ CONSUMIDO (apagado com
 * `DELETE ... RETURNING`, o que garante o uso único: um segundo envio do mesmo
 * desafio não encontra a linha). Aqui só se confere tipo, dono e validade.
 */
export function validarChallengeConsumido(
  registro: ChallengeArmazenado | null | undefined,
  esperado: { tipo: TipoChallenge; userId: string | null },
  agora: Date
): { ok: true } | { ok: false; motivo: MotivoChallengeRecusado } {
  if (!registro) return { ok: false, motivo: 'nao_encontrado' };
  if (registro.type !== esperado.tipo) return { ok: false, motivo: 'tipo_incorreto' };
  if (registro.user_id !== esperado.userId) return { ok: false, motivo: 'usuario_incorreto' };
  const expira = new Date(registro.expires_at).getTime();
  if (Number.isNaN(expira) || expira <= agora.getTime()) return { ok: false, motivo: 'expirado' };
  return { ok: true };
}

/**
 * O contador do autenticador só pode crescer. Autenticadores que não o
 * implementam informam sempre 0 (armazenado 0 e informado 0 são aceitos).
 * Informado menor ou igual ao armazenado, com algum valor positivo, indica
 * credencial clonada ou resposta reapresentada — recusa.
 */
export function validarContador(
  armazenado: number,
  informado: number
): { ok: true; novo: number } | { ok: false; motivo: 'contador_regrediu' | 'contador_invalido' } {
  if (
    !Number.isFinite(armazenado) ||
    !Number.isFinite(informado) ||
    armazenado < 0 ||
    informado < 0
  ) {
    return { ok: false, motivo: 'contador_invalido' };
  }
  if (armazenado === 0 && informado === 0) return { ok: true, novo: 0 };
  if (informado > armazenado) return { ok: true, novo: informado };
  return { ok: false, motivo: 'contador_regrediu' };
}

export function limiteDePasskeysAtingido(quantidadeAtual: number): boolean {
  return quantidadeAtual >= MAX_PASSKEYS_POR_USUARIO;
}

export function normalizarNomePasskey(nome: unknown): string {
  if (typeof nome !== 'string') return NOME_PASSKEY_PADRAO;
  const limpo = nome.replace(/\s+/g, ' ').trim().slice(0, NOME_PASSKEY_MAX);
  return limpo.length > 0 ? limpo : NOME_PASSKEY_PADRAO;
}

// ───────────────────────────── base64url ─────────────────────────────

export function bytesParaBase64url(bytes: Uint8Array): string {
  let binario = '';
  for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i]);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64urlParaBytes(valor: string): Uint8Array {
  const padding = '='.repeat((4 - (valor.length % 4)) % 4);
  const binario = atob((valor + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/**
 * Lê o `challenge` de dentro do `clientDataJSON` (base64url) da resposta do
 * navegador. É só um índice para achar o desafio guardado: quem prova que o
 * desafio é o certo é a verificação da assinatura, não esta leitura.
 */
export function extrairChallengeDoClientData(clientDataJSON: string): string | null {
  try {
    const texto = new TextDecoder().decode(base64urlParaBytes(clientDataJSON));
    const dados: unknown = JSON.parse(texto);
    if (dados && typeof dados === 'object' && 'challenge' in dados) {
      const challenge = (dados as { challenge: unknown }).challenge;
      if (typeof challenge === 'string' && challenge.length > 0 && challenge.length <= 512) {
        return challenge;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolve o RP ID (hostname) e a origem esperada a partir do header `Origin`,
 * aceitando só origens da allowlist. Uma passkey fica presa ao RP ID em que
 * foi criada; origem fora da lista não registra nem verifica nada.
 */
export function resolverRp(
  origin: string | null,
  origemPermitida: (origin: string) => boolean
): { rpID: string; origin: string } | null {
  if (!origin || !origemPermitida(origin)) return null;
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return null;
    return { rpID: url.hostname, origin: url.origin };
  } catch {
    return null;
  }
}

// ───────────────────────────── sessões MFA ─────────────────────────────

export interface ClaimsMfa {
  aal: string | null;
  /** Momento (ms epoch) do TOTP mais recente na claim `amr`, se houver. */
  totpEm: number | null;
}

/** Lê `aal` e `amr` do payload do JWT (já validado pelo Auth antes). */
export function lerClaimsMfa(payload: Record<string, unknown> | null): ClaimsMfa {
  if (!payload) return { aal: null, totpEm: null };
  const aal = typeof payload['aal'] === 'string' ? (payload['aal'] as string) : null;
  let totpEm: number | null = null;
  const amr = payload['amr'];
  if (Array.isArray(amr)) {
    for (const entrada of amr) {
      if (!entrada || typeof entrada !== 'object') continue;
      const { method, timestamp } = entrada as { method?: unknown; timestamp?: unknown };
      if (method === 'totp' && typeof timestamp === 'number' && Number.isFinite(timestamp)) {
        const ms = timestamp * 1000;
        if (totpEm === null || ms > totpEm) totpEm = ms;
      }
    }
  }
  return { aal, totpEm };
}

/**
 * Decide se a verificação TOTP da sessão pode virar um registro em
 * `mfa_sessions`: a sessão precisa estar em aal2 e o TOTP ter sido feito agora
 * há pouco (senão o registro afirmaria uma verificação que não aconteceu agora).
 */
export function avaliarVerificacaoMfa(
  claims: ClaimsMfa,
  agora: Date
): { ok: true; verificadoEm: Date } | { ok: false; motivo: 'sem_aal2' | 'verificacao_antiga' } {
  if (claims.aal !== 'aal2' || claims.totpEm === null) return { ok: false, motivo: 'sem_aal2' };
  const idade = agora.getTime() - claims.totpEm;
  if (idade > MFA_VERIFICACAO_JANELA_MS) return { ok: false, motivo: 'verificacao_antiga' };
  // Relógio do Auth levemente à frente do nosso: nunca registra no futuro.
  return { ok: true, verificadoEm: new Date(Math.min(claims.totpEm, agora.getTime())) };
}

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^[0-9a-fA-F:]+$/;

/** Primeiro IP válido de `x-forwarded-for` (ou do valor único informado). */
export function extrairIp(cabecalho: string | null | undefined): string | null {
  if (!cabecalho) return null;
  const primeiro = cabecalho.split(',')[0]?.trim() ?? '';
  if (IPV4.test(primeiro)) {
    return primeiro.split('.').every((p) => Number(p) <= 255) ? primeiro : null;
  }
  if (primeiro.includes(':') && IPV6.test(primeiro) && primeiro.length <= 45) return primeiro;
  return null;
}

export function normalizarUserAgent(valor: string | null | undefined): string | null {
  const limpo = (valor ?? '').trim().slice(0, 255);
  return limpo.length > 0 ? limpo : null;
}
