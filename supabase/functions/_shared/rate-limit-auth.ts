/**
 * Rate limit das funções de autenticação (pré-login e SSO).
 *
 * Essas rotas lidam com credencial: sem limite, um atacante testa tokens ou
 * dispara fluxos de SSO em volume. O limite é por IP + endpoint (mesma tabela
 * de `_shared/rate-limit.ts`) e falha **fechada**: se o contador não responder,
 * a rota de autenticação nega, em vez de liberar.
 */
import { checkRateLimit, rateLimitResponse, type RateLimitResult } from './rate-limit.ts';

function desligado(): boolean {
  return (
    (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(
      'RATE_LIMIT_DESLIGADO'
    ) === '1'
  );
}

/** IP de origem: primeiro item do `x-forwarded-for` posto pelo Supabase. */
export function ipDaRequisicao(req: Request): string {
  const encaminhado = req.headers.get('x-forwarded-for');
  if (encaminhado) {
    const primeiro = encaminhado.split(',')[0]?.trim();
    if (primeiro) return primeiro;
  }
  return req.headers.get('x-real-ip')?.trim() || '0.0.0.0';
}

export interface OpcoesRateLimitAuth {
  endpoint: string;
  limit: number;
  windowSeconds?: number;
}

/**
 * Devolve `null` quando a requisição pode seguir e a resposta 429 quando o IP
 * estourou o limite. `cliente` precisa ser um client com privilégio de execução
 * em `rate_limit_check` (service role nas funções de auth).
 */
export async function excedeuRateLimitAuth(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cliente: any,
  req: Request,
  corsHeaders: Record<string, string>,
  opts: OpcoesRateLimitAuth
): Promise<Response | null> {
  // Os testes de contrato injetam um client falso que não implementa
  // `rate_limit_check`; sem o desligamento explícito toda rota viraria 429.
  if (desligado()) return null;

  const resultado: RateLimitResult = await checkRateLimit(cliente, {
    endpoint: opts.endpoint,
    ip: ipDaRequisicao(req),
    limit: opts.limit,
    windowSeconds: opts.windowSeconds ?? 60,
    userAgent: req.headers.get('user-agent') ?? null,
    failureMode: 'closed',
  });
  if (resultado.allowed) return null;
  return rateLimitResponse(resultado, corsHeaders);
}
