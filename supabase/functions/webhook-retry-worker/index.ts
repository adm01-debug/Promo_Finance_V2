// Worker interno: consome webhooks pendentes/retrying prontos e reencaminha
// para o edge function correto de cada origem. Chamado por pg_cron a cada minuto
// e sob demanda pelo webhook-replay.
import { createErrorResponse } from '../_shared/validation.ts';
import { createLogger } from '../_shared/logger.ts';
import { markSuccess, markFailure, RetryableError } from '../_shared/webhook-idempotency.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { exigirChamadaInterna } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
import { resolveSecret } from '../_shared/webhook-auth.ts';
import { RetryBodySchema } from './schema.ts';

/** E-160: dependências injetáveis do worker (auth interna e HTTP de replay). */
export interface DepsRetryWorker extends DepsServico {
  exigirChamadaInterna: typeof exigirChamadaInterna;
  fetch: typeof fetch;
}

const depsPadrao: DepsRetryWorker = {
  ...depsServicoPadrao,
  exigirChamadaInterna,
  fetch: (input, init) => fetch(input, init),
};

const logger = createLogger('webhook-retry-worker');

/** Header de credencial usado no replay de `source`, espelhando o webhook de destino. */
function credencialDeReplay(source: string): string {
  return source === 'asaas' ? 'asaas-access-token' : 'x-webhook-token';
}

// Mapa source → função de reprocessamento. Cada handler recebe o payload salvo
// e deve reexecutar a lógica de negócio de forma idempotente.
const HANDLERS: Record<
  string,
  (
    payload: unknown,
    supabase: ReturnType<DepsServico['supabase']>,
    deps: DepsRetryWorker
  ) => Promise<void>
> = {
  // Asaas: reinvoca o próprio webhook via HTTP interno reproduzindo o payload.
  asaas: async (payload, _supabase, deps) => {
    const url = deps.env('SUPABASE_URL')!;
    const token = deps.env('ASAAS_WEBHOOK_TOKEN');
    if (!token) throw new Error('ASAAS_WEBHOOK_TOKEN ausente para replay');
    const resp = await deps.fetch(`${url}/functions/v1/asaas-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': token,
        'x-replay': '1',
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new RetryableError(`asaas replay HTTP ${resp.status}: ${txt.slice(0, 300)}`);
    }
  },

  // Evento do extinto Bitrix24: o endpoint de origem responde 200 sem processar
  // (aposentado — docs/migracao/BITRIX24-SUBSTITUICAO.md), então reenviar só
  // queimaria tentativas. O registro é fechado como processado (replayed).
  bitrix24: async () => {
    // no-op: a chegada do evento já ficou registrada em `webhooks_log`.
  },

  // Bling/WhatsApp: o corpo salvo é reenviado ao webhook de origem com
  // a credencial compartilhada do provedor (integration_secrets, env como
  // bootstrap). Ninguém é chamado quando o segredo não está configurado.
  ...Object.fromEntries(
    (['bling', 'whatsapp'] as const).map((source) => [
      source,
      async (
        payload: unknown,
        supabase: ReturnType<DepsServico['supabase']>,
        deps: DepsRetryWorker
      ) => {
        const url = deps.env('SUPABASE_URL')!;
        const secret = await resolveSecret(supabase as never, source);
        if (!secret) {
          throw new RetryableError(`segredo de webhook ausente para replay de ${source}`);
        }
        const resp = await deps.fetch(`${url}/functions/v1/${source}-webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            [credencialDeReplay(source)]: secret,
            'x-replay': '1',
          },
          body: JSON.stringify(payload),
        });
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '');
          throw new RetryableError(`${source} replay HTTP ${resp.status}: ${txt.slice(0, 300)}`);
        }
      },
    ])
  ),
};

async function processar(req: Request, deps: DepsRetryWorker): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  // E-166: pg_cron e webhook-replay chamam por POST; outro método é erro do chamador.
  if (req.method !== 'POST') {
    return problem(req, 'METHOD_NOT_ALLOWED', 'Use POST neste endpoint.');
  }

  const guard = await deps.exigirChamadaInterna(req);
  if (!guard.ok) return guard.resposta;

  try {
    const supabase = deps.supabase();
    const rawBody = await req.json().catch(() => ({}));
    const parsed = RetryBodySchema.safeParse(rawBody);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, corsHeaders);
    const body = parsed.data;
    const limit = Math.min(Number(body.limit ?? 25), 200);

    const { data, error } = await supabase.rpc('webhook_dequeue_retries', { p_limit: limit });
    if (error) {
      // etapa 200: detalhe do Postgres só no log; a resposta é pública.
      logger.error('falha no dequeue', { error: (error as Error).message });
      return createErrorResponse(
        'Falha ao enfileirar retentativas de webhook.',
        500,
        undefined,
        req
      );
    }

    const rows = (data ?? []) as Array<{
      id: string;
      source: string;
      event_type: string | null;
      payload: unknown;
    }>;

    let ok = 0;
    let failed = 0;
    let semHandler = 0;
    for (const row of rows) {
      const handler = HANDLERS[row.source];
      if (!handler) {
        // Lacuna de configuração do worker, não erro de payload: retryable=true
        // devolve o evento ao backoff do banco em vez de matá-lo no DLQ.
        logger.error('source sem handler de replay', {
          source: row.source,
          webhook_id: row.id,
        });
        await markFailure(
          supabase,
          row.id,
          `sem handler de replay para source=${row.source}`,
          true
        );
        semHandler++;
        continue;
      }
      try {
        await handler(row.payload, supabase, deps);
        // O replay via HTTP marca sucesso via claim; garantimos idempotência final aqui.
        await markSuccess(supabase, row.id, { replayed: true });
        ok++;
      } catch (e) {
        const msg = (e as Error).message;
        await markFailure(supabase, row.id, msg, true);
        failed++;
      }
    }

    logger.info('Retry worker executado', { picked: rows.length, ok, failed, semHandler });

    return new Response(JSON.stringify({ picked: rows.length, ok, failed, semHandler }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    logger.error('Falha no retry worker', { error: (e as Error).message });
    return createErrorResponse('Erro interno no worker de retentativas.', 500, undefined, req);
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsRetryWorker = depsPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('webhook-retry-worker', handler));
}
