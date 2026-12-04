/**
 * Etapa 175 — material de assinatura dos convites de contador.
 *
 * Chave dedicada `CONTADOR_INVITE_SECRET` primeiro (rotacionável, obrigatória
 * no manifesto); `SUPABASE_JWT_SECRET` só como legado datado, para não
 * derrubar convites emitidos antes da chave dedicada existir. A
 * `SUPABASE_SERVICE_ROLE_KEY` nunca assina: é credencial de acesso ao banco e
 * um token forjado com ela daria acesso administrativo total.
 */
export type OrigemChave = "dedicada" | "jwt_legado" | "ausente";

export interface ChaveAssinatura {
  segredo: string | null;
  origem: OrigemChave;
  /** Candidatas em ordem de prioridade, já sem vazios. */
  candidatas: string[];
}

export function resolverChaveAssinatura(
  env: (nome: string) => string | undefined,
): ChaveAssinatura {
  const dedicada = env("CONTADOR_INVITE_SECRET") || undefined;
  if (dedicada) {
    return { segredo: dedicada, origem: "dedicada", candidatas: [dedicada] };
  }

  const legado = env("SUPABASE_JWT_SECRET") || undefined;
  if (legado) {
    return { segredo: legado, origem: "jwt_legado", candidatas: [legado] };
  }

  return { segredo: null, origem: "ausente", candidatas: [] };
}
