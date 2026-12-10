/**
 * Regras puras dos tokens de segurança da conta (reset de senha e verificação
 * de e-mail). O segredo de verdade continua sendo o do Supabase Auth; as
 * tabelas `password_reset_tokens` e `email_verifications` guardam o ciclo de
 * vida (emissão, expiração, uso) com um marcador opaco já em hash, para
 * auditoria. Nada aqui lida com token em claro.
 */

/** Mesma janela do link de recuperação do Auth (1 h). */
export const RESET_TTL_MINUTOS = 60;
/** Validade de uma solicitação de verificação de e-mail. */
export const VERIFICACAO_EMAIL_TTL_HORAS = 24;
/** Intervalo mínimo entre dois reenvios de verificação de e-mail. */
export const REENVIO_VERIFICACAO_COOLDOWN_S = 60;

export type StatusToken = 'ativo' | 'expirado' | 'usado';

export interface TokenCicloDeVida {
  expires_at: string;
  used_at: string | null;
}

export function calcularExpiracao(emissao: Date, ttlMinutos: number): Date {
  return new Date(emissao.getTime() + ttlMinutos * 60_000);
}

/** Uso único: token usado (ou invalidado por um mais novo) vence a expiração. */
export function avaliarToken(token: TokenCicloDeVida, agora: Date): StatusToken {
  if (token.used_at) return 'usado';
  return new Date(token.expires_at).getTime() > agora.getTime() ? 'ativo' : 'expirado';
}

export const ROTULO_STATUS_TOKEN: Record<StatusToken, string> = {
  ativo: 'Ativo',
  expirado: 'Expirado',
  usado: 'Usado / invalidado',
};

/**
 * Ids que devem ser invalidados quando um novo token é emitido para o usuário:
 * todos os outros ainda ativos (espelha o trigger `invalidate_old_tokens`).
 */
export function tokensASuperseder(
  tokens: Array<TokenCicloDeVida & { id: string; user_id: string }>,
  novo: { id: string; user_id: string },
  agora: Date
): string[] {
  return tokens
    .filter(
      (t) => t.user_id === novo.user_id && t.id !== novo.id && avaliarToken(t, agora) === 'ativo'
    )
    .map((t) => t.id);
}

/** Últimos caracteres do hash: identificam o registro sem expor o hash inteiro. */
export function finalDoHash(hash: string, tamanho = 6): string {
  return hash.length <= tamanho ? hash : hash.slice(-tamanho);
}

// --- Link de redefinição de senha ------------------------------------------

/** Resposta de `status_token_reset_senha` (null = nenhum registro de auditoria). */
export interface StatusTokenReset {
  is_valid: boolean;
  used_at: string | null;
  expires_at: string;
}

export type StatusLinkReset = 'sem_registro' | StatusToken;

/**
 * Situação do link segundo a auditoria. Sem registro (link emitido antes da
 * auditoria ou fora dela) não bloqueia: o Auth nativo segue como autoridade.
 * `sessaoDesde` é o início da sessão de recuperação: um token que já tinha sido
 * usado ou expirado ANTES dela é de outro link (o atual não foi auditado) e é
 * ignorado, para não travar quem tem um link válido do Auth.
 */
export function avaliarStatusLinkReset(
  reg: StatusTokenReset | null,
  sessaoDesde: Date | null = null
): StatusLinkReset {
  if (!reg) return 'sem_registro';
  if (sessaoDesde) {
    const antes = (iso: string) => new Date(iso).getTime() < sessaoDesde.getTime();
    if (reg.used_at ? antes(reg.used_at) : antes(reg.expires_at)) return 'sem_registro';
  }
  if (reg.used_at) return 'usado';
  return reg.is_valid ? 'ativo' : 'expirado';
}

export function bloqueiaRedefinicao(status: StatusLinkReset): boolean {
  return status === 'usado' || status === 'expirado';
}

export interface MensagemLink {
  titulo: string;
  texto: string;
}

export const MENSAGEM_LINK_INVALIDO: MensagemLink = {
  titulo: 'Link Inválido ou Expirado',
  texto:
    'Este link de recuperação de senha é inválido ou já expirou. Solicite um novo reset de senha.',
};

const MENSAGEM_LINK_EXPIRADO: MensagemLink = {
  titulo: 'Link Expirado',
  texto: 'Este link de recuperação expirou. Solicite um novo reset de senha.',
};

const MENSAGEM_LINK_USADO: MensagemLink = {
  titulo: 'Link já utilizado',
  texto:
    'Este link de recuperação já foi usado ou foi substituído por um mais recente. Solicite um novo reset de senha se ainda precisar.',
};

export function mensagemLinkReset(status: StatusLinkReset): MensagemLink {
  if (status === 'usado') return MENSAGEM_LINK_USADO;
  if (status === 'expirado') return MENSAGEM_LINK_EXPIRADO;
  return MENSAGEM_LINK_INVALIDO;
}

/** Classifica o `error_description`/`error` que o Auth devolve na URL do link. */
export function classificarErroLink(erro: string | null): StatusLinkReset {
  if (!erro) return 'sem_registro';
  return /expired|expirad/i.test(erro) ? 'expirado' : 'sem_registro';
}

// --- Verificação de e-mail --------------------------------------------------

export interface VerificacaoEmail {
  email: string;
  verified_at: string | null;
  expires_at: string;
  created_at: string | null;
}

export type SituacaoVerificacaoEmail = 'verificado' | 'pendente' | 'expirado' | 'nao_solicitado';

/**
 * `emailConfirmadoEm` vem do Auth (fonte de verdade); o histórico só descreve
 * as solicitações. E-mail já confirmado vence qualquer registro pendente.
 */
export function situacaoVerificacaoEmail(
  emailConfirmadoEm: string | null | undefined,
  verificacoes: VerificacaoEmail[],
  emailAtual: string,
  agora: Date
): SituacaoVerificacaoEmail {
  if (emailConfirmadoEm) return 'verificado';
  const doEmail = verificacoes.filter(
    (v) => v.email.toLowerCase() === emailAtual.toLowerCase() && !v.verified_at
  );
  if (doEmail.length === 0) return 'nao_solicitado';
  return doEmail.some((v) => new Date(v.expires_at).getTime() > agora.getTime())
    ? 'pendente'
    : 'expirado';
}

export interface PermissaoReenvio {
  pode: boolean;
  aguardarSegundos: number;
}

export function podeReenviarVerificacao(
  ultimaEmissao: string | null | undefined,
  agora: Date,
  cooldownSegundos = REENVIO_VERIFICACAO_COOLDOWN_S
): PermissaoReenvio {
  if (!ultimaEmissao) return { pode: true, aguardarSegundos: 0 };
  const decorrido = (agora.getTime() - new Date(ultimaEmissao).getTime()) / 1000;
  const falta = Math.ceil(cooldownSegundos - decorrido);
  return falta > 0 ? { pode: false, aguardarSegundos: falta } : { pode: true, aguardarSegundos: 0 };
}
