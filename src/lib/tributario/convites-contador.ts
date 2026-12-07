/** Linha de `convites_contador` sem `token`/`token_hash` (nunca expostos na UI). */
export interface ConviteContador {
  id: string;
  empresa_id: string;
  email: string;
  nome: string | null;
  status: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export type StatusConvite = 'pendente' | 'aceito' | 'expirado' | 'revogado';

export const COLUNAS_CONVITE_LISTA =
  'id, empresa_id, email, nome, status, expires_at, accepted_at, revoked_at, created_at';

/**
 * Status derivado dos timestamps (a coluna `status` não é atualizada pelo
 * aceite). Mesma ordem de `validar-token-contador`: revogado e expirado negam
 * o acesso antes de qualquer outra coisa.
 */
export function derivarStatusConvite(
  convite: Pick<ConviteContador, 'accepted_at' | 'revoked_at' | 'expires_at'>,
  agora: Date = new Date()
): StatusConvite {
  if (convite.revoked_at) return 'revogado';
  if (new Date(convite.expires_at).getTime() < agora.getTime()) return 'expirado';
  if (convite.accepted_at) return 'aceito';
  return 'pendente';
}

/** Só convites com acesso ainda válido fazem sentido revogar. */
export function podeRevogarConvite(status: StatusConvite): boolean {
  return status === 'pendente' || status === 'aceito';
}
