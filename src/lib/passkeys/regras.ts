/**
 * Regras puras da tela de passkeys e de sessões MFA (sem React, sem rede).
 * As regras que o servidor impõe (desafio, contador, limite) ficam em
 * supabase/functions/_shared/webauthn-regras.ts; aqui está só o que a interface
 * precisa para validar, classificar e rotular.
 */

export const NOME_PASSKEY_MAX = 60;
export const MAX_PASSKEYS = 10;

export interface Passkey {
  id: string;
  credential_id: string;
  friendly_name: string | null;
  device_type: string | null;
  backed_up: boolean | null;
  transports: string[] | null;
  counter: number;
  created_at: string;
  last_used_at: string | null;
}

export interface SessaoMfa {
  id: string;
  factor_id: string;
  verified: boolean | null;
  verified_at: string | null;
  expires_at: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
}

/** Devolve a mensagem de erro do nome, ou `null` quando o nome é aceito. */
export function validarNomePasskey(nome: string): string | null {
  const limpo = nome.trim();
  if (limpo.length === 0) return 'Informe um nome para identificar este dispositivo.';
  if (limpo.length > NOME_PASSKEY_MAX) {
    return `O nome pode ter no máximo ${NOME_PASSKEY_MAX} caracteres.`;
  }
  return null;
}

export function normalizarNome(nome: string): string {
  return nome.replace(/\s+/g, ' ').trim();
}

export function nomeDaPasskey(passkey: Pick<Passkey, 'friendly_name'>): string {
  const nome = passkey.friendly_name?.trim();
  return nome ? nome : 'Passkey sem nome';
}

/** Passkeys multi-dispositivo (iCloud, Google) sobrevivem à troca de aparelho. */
export function rotuloTipoPasskey(passkey: Pick<Passkey, 'device_type' | 'backed_up'>): string {
  if (passkey.device_type === 'multiDevice') {
    return passkey.backed_up ? 'Sincronizada na nuvem' : 'Multi-dispositivo';
  }
  if (passkey.device_type === 'singleDevice') return 'Somente neste dispositivo';
  return 'Tipo não informado';
}

export function limiteDePasskeys(quantidade: number): boolean {
  return quantidade >= MAX_PASSKEYS;
}

/** Sessão MFA ativa: verificada e ainda dentro da validade. */
export function sessaoMfaAtiva(sessao: SessaoMfa, agora: Date): boolean {
  if (!sessao.verified || !sessao.verified_at) return false;
  const expira = new Date(sessao.expires_at).getTime();
  return !Number.isNaN(expira) && expira > agora.getTime();
}

export function classificarSessoesMfa(
  sessoes: readonly SessaoMfa[],
  agora: Date
): { ativas: SessaoMfa[]; anteriores: SessaoMfa[] } {
  const ativas: SessaoMfa[] = [];
  const anteriores: SessaoMfa[] = [];
  for (const sessao of sessoes) {
    (sessaoMfaAtiva(sessao, agora) ? ativas : anteriores).push(sessao);
  }
  return { ativas, anteriores };
}

/** "3 h 20 min", "45 min" ou "menos de 1 min" até a expiração da sessão MFA. */
export function tempoRestanteMfa(expiresAt: string, agora: Date): string {
  const restanteMs = new Date(expiresAt).getTime() - agora.getTime();
  if (Number.isNaN(restanteMs) || restanteMs <= 0) return 'expirada';
  const minutos = Math.floor(restanteMs / 60_000);
  if (minutos < 1) return 'menos de 1 min';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/** Sistema e navegador a partir do user-agent gravado na verificação. */
export function resumirDispositivo(userAgent: string | null | undefined): string {
  if (!userAgent) return 'Dispositivo desconhecido';
  const sistemas: [RegExp, string][] = [
    [/iPhone|iPad/i, 'iOS'],
    [/Android/i, 'Android'],
    [/Windows NT/i, 'Windows'],
    [/Mac OS X/i, 'macOS'],
    [/Linux/i, 'Linux'],
  ];
  // Edge e Opera também dizem "Chrome": os mais específicos vêm primeiro.
  const navegadores: [RegExp, string][] = [
    [/Edg(e|A|iOS)?\//i, 'Edge'],
    [/OPR\//i, 'Opera'],
    [/Firefox\//i, 'Firefox'],
    [/Chrome\/|CriOS\//i, 'Chrome'],
    [/Safari\//i, 'Safari'],
  ];
  const so = sistemas.find(([re]) => re.test(userAgent))?.[1] ?? 'Sistema desconhecido';
  const nav = navegadores.find(([re]) => re.test(userAgent))?.[1] ?? 'navegador desconhecido';
  return `${nav} em ${so}`;
}

/** Traduz o erro do navegador (DOMException) ou do servidor para o usuário. */
export function mensagemErroPasskey(erro: unknown): string {
  const nome = erro !== null && typeof erro === 'object' ? errorName(erro) : '';
  switch (nome) {
    case 'NotAllowedError':
      return 'A operação foi cancelada ou demorou demais. Tente novamente.';
    case 'InvalidStateError':
      return 'Este dispositivo já está cadastrado como passkey.';
    case 'SecurityError':
      return 'Erro de segurança. Confirme que está acessando o sistema por HTTPS.';
    case 'NotSupportedError':
      return 'Este navegador ou dispositivo não suporta passkeys.';
    case 'AbortError':
      return 'A operação foi interrompida.';
    default:
      return erro instanceof Error && erro.message
        ? erro.message
        : 'Não foi possível concluir a operação.';
  }
}

function errorName(erro: unknown): string {
  const nome = (erro as { name?: unknown }).name;
  return typeof nome === 'string' ? nome : '';
}

// ───────────────────────────── conversões WebAuthn ─────────────────────────────

export function base64urlParaBuffer(valor: string): ArrayBuffer {
  const padding = '='.repeat((4 - (valor.length % 4)) % 4);
  const binario = atob((valor + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes.buffer;
}

export function bufferParaBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binario = '';
  for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i]);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface DescritorJSON {
  id: string;
  type: 'public-key';
  transports?: string[];
}

export interface OpcoesCriacaoJSON {
  challenge: string;
  rp: { name: string; id?: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: { type: 'public-key'; alg: number }[];
  timeout?: number;
  excludeCredentials?: DescritorJSON[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  attestation?: AttestationConveyancePreference;
}

export interface OpcoesAutenticacaoJSON {
  challenge: string;
  rpId?: string;
  timeout?: number;
  allowCredentials?: DescritorJSON[];
  userVerification?: UserVerificationRequirement;
}

function descritores(
  lista: DescritorJSON[] | undefined
): PublicKeyCredentialDescriptor[] | undefined {
  return lista?.map((d) => ({
    type: d.type,
    id: base64urlParaBuffer(d.id),
    transports: d.transports as AuthenticatorTransport[] | undefined,
  }));
}

export function opcoesCriacaoParaNavegador(
  json: OpcoesCriacaoJSON
): PublicKeyCredentialCreationOptions {
  return {
    challenge: base64urlParaBuffer(json.challenge),
    rp: json.rp,
    user: {
      id: base64urlParaBuffer(json.user.id),
      name: json.user.name,
      displayName: json.user.displayName,
    },
    pubKeyCredParams: json.pubKeyCredParams,
    timeout: json.timeout,
    excludeCredentials: descritores(json.excludeCredentials),
    authenticatorSelection: json.authenticatorSelection,
    attestation: json.attestation,
  };
}

export function opcoesAutenticacaoParaNavegador(
  json: OpcoesAutenticacaoJSON
): PublicKeyCredentialRequestOptions {
  return {
    challenge: base64urlParaBuffer(json.challenge),
    rpId: json.rpId,
    timeout: json.timeout,
    allowCredentials: descritores(json.allowCredentials),
    userVerification: json.userVerification,
  };
}

/** Resposta de `navigator.credentials.create` no formato que o servidor valida. */
export function credencialCriacaoParaJson(credencial: PublicKeyCredential) {
  const resposta = credencial.response as AuthenticatorAttestationResponse;
  return {
    id: credencial.id,
    rawId: bufferParaBase64url(credencial.rawId),
    type: 'public-key' as const,
    authenticatorAttachment: credencial.authenticatorAttachment ?? undefined,
    clientExtensionResults: credencial.getClientExtensionResults(),
    response: {
      clientDataJSON: bufferParaBase64url(resposta.clientDataJSON),
      attestationObject: bufferParaBase64url(resposta.attestationObject),
      transports: resposta.getTransports?.() ?? [],
    },
  };
}

/** Resposta de `navigator.credentials.get` no formato que o servidor valida. */
export function credencialAutenticacaoParaJson(credencial: PublicKeyCredential) {
  const resposta = credencial.response as AuthenticatorAssertionResponse;
  return {
    id: credencial.id,
    rawId: bufferParaBase64url(credencial.rawId),
    type: 'public-key' as const,
    authenticatorAttachment: credencial.authenticatorAttachment ?? undefined,
    clientExtensionResults: credencial.getClientExtensionResults(),
    response: {
      clientDataJSON: bufferParaBase64url(resposta.clientDataJSON),
      authenticatorData: bufferParaBase64url(resposta.authenticatorData),
      signature: bufferParaBase64url(resposta.signature),
      userHandle: resposta.userHandle ? bufferParaBase64url(resposta.userHandle) : undefined,
    },
  };
}

export function webauthnSuportado(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential === 'function' &&
    typeof navigator !== 'undefined' &&
    !!navigator.credentials
  );
}
