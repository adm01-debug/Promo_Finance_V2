/**
 * E-171: ordem única de entrada dos webhooks públicos.
 *
 *   auth → rate limit → parse → validate → (idempotência, no handler)
 *
 * - auth primeiro, sobre o corpo BRUTO: a assinatura cobre os bytes originais
 *   e requisição forjada não consome cota de rate limit de ninguém;
 * - rate limit antes do parse: um flood autenticado não paga JSON.parse nem
 *   validação de schema;
 * - parse e validate devolvem 422 com CORS (envelope de contrato);
 * - idempotência (`processWithIdempotency`) fica no handler, depois daqui,
 *   porque a chave externa depende do payload já validado.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { checkRateLimit, rateLimitResponse } from './rate-limit.ts';
import { createValidationErrorResponse } from './contract-response.ts';

type Etapa = Promise<Response | null>;

export interface WebhookPipelineSpec<V> {
  req: Request;
  corsHeaders: Record<string, string>;
  /** 1. Prova de origem sobre o corpo bruto. `Response` = rejeita. */
  auth: (rawBody: string) => Etapa;
  /** 2. Rate limit. `Response` = rejeita (429). */
  rateLimit: () => Etapa;
  /** 3. Parse do corpo. Lançar = 422 `invalid_json`. Padrão: `JSON.parse`. */
  parse?: (rawBody: string, req: Request) => unknown;
  /** 4. Validação do contrato. */
  validate: (
    payload: unknown
  ) => { success: true; value: V } | { success: false; response: Response };
}

export type WebhookPipelineResult<V> =
  | { ok: true; rawBody: string; payload: unknown; validated: V }
  | { ok: false; response: Response };

export function respostaJsonMalformado(corsHeaders: Record<string, string>): Response {
  return createValidationErrorResponse(
    [{ path: '$', message: 'JSON malformado', code: 'invalid_json' }],
    corsHeaders
  );
}

export async function webhookPipeline<V>(
  spec: WebhookPipelineSpec<V>
): Promise<WebhookPipelineResult<V>> {
  const rawBody = await spec.req.text();

  const negadoAuth = await spec.auth(rawBody);
  if (negadoAuth) return { ok: false, response: negadoAuth };

  const negadoRate = await spec.rateLimit();
  if (negadoRate) return { ok: false, response: negadoRate };

  let payload: unknown;
  try {
    payload = spec.parse ? spec.parse(rawBody, spec.req) : JSON.parse(rawBody);
  } catch {
    return { ok: false, response: respostaJsonMalformado(spec.corsHeaders) };
  }

  const validacao = spec.validate(payload);
  if (!validacao.success) return { ok: false, response: validacao.response };

  return { ok: true, rawBody, payload, validated: validacao.value };
}

/** Rate limit por IP de origem (primeiro `x-forwarded-for`). */
export function rateLimitPorIp(
  supabase: SupabaseClient | (() => SupabaseClient),
  opcoes: {
    req: Request;
    endpoint: string;
    corsHeaders: Record<string, string>;
    limit?: number;
    windowSeconds?: number;
    ipPadrao?: string;
    aoBloquear?: () => void;
  }
): () => Etapa {
  return async () => {
    const cliente = typeof supabase === 'function' ? supabase() : supabase;
    const ip = (opcoes.req.headers.get('x-forwarded-for') || opcoes.ipPadrao || '0.0.0.0')
      .split(',')[0]
      .trim();
    const rl = await checkRateLimit(cliente, {
      endpoint: opcoes.endpoint,
      ip,
      limit: opcoes.limit ?? 120,
      windowSeconds: opcoes.windowSeconds ?? 60,
      userAgent: opcoes.req.headers.get('user-agent'),
    });
    if (rl.allowed) return null;
    opcoes.aoBloquear?.();
    return rateLimitResponse(rl, opcoes.corsHeaders);
  };
}
