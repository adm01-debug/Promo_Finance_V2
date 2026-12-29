import {
  Bitrix24WebhookSchema,
  Bitrix24WebhookV2Schema,
  createErrorResponse,
} from '../_shared/validation.ts';
import {
  contractVersionHeaders,
  validateVersionedContract,
} from '../_shared/versioned-contract.ts';
import {
  rateLimitPorIp,
  respostaJsonMalformado,
  webhookPipeline,
} from '../_shared/webhook-pipeline.ts';
import { authenticateWebhook, resolveSecret } from '../_shared/webhook-auth.ts';
import { processWithIdempotency } from '../_shared/webhook-idempotency.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { respostaIntegracaoDesativada } from '../_shared/resilience.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';

/**
 * Bitrix24 aposentado (2026-12-21) — ver `docs/migracao/BITRIX24-SUBSTITUICAO.md`.
 *
 * O hub nunca esteve conectado a nada de negócio: nenhum consumidor lia os
 * eventos daqui (só `webhooks_log`/retry, que é auditoria). O endpoint não é
 * removido porque o caminho ainda é publicado e um `event_handler` esquecido do
 * lado do Bitrix passaria a receber 404 — este corte mantém a prova de origem,
 * o rate limit e o registro do evento em `webhooks_log`, mas não processa nem
 * reprocessa nada e avisa o remetente com `aposentado: true`.
 */
const log = createLogger('bitrix24-webhook');

/** Comparação de segredos em tempo constante-ish (mesmo estilo do auth-guard). */
function segredosIguais(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const CHAVES_PROIBIDAS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * E-170: eventos nativos do Bitrix24 chegam como
 * `application/x-www-form-urlencoded` (`event=...&data[FIELDS][ID]=1&
 * auth[application_token]=...`). Converte as chaves com colchetes em objeto
 * aninhado — o mesmo formato do JSON, que segue aceito.
 */
export function parseFormBitrix(rawBody: string): Record<string, unknown> {
  const raiz: Record<string, unknown> = {};
  for (const [chave, valor] of new URLSearchParams(rawBody)) {
    const partes = chave.replace(/\]/g, '').split('[');
    if (partes.some((p) => CHAVES_PROIBIDAS.has(p) || p === '')) continue;
    let atual = raiz;
    for (const parte of partes.slice(0, -1)) {
      const prox = atual[parte];
      if (typeof prox !== 'object' || prox === null) atual[parte] = {};
      atual = atual[parte] as Record<string, unknown>;
    }
    atual[partes[partes.length - 1]] = valor;
  }
  return raiz;
}

/** JSON por padrão; form-urlencoded quando o Content-Type diz. */
export function parseCorpoBitrix(rawBody: string, req: Request): Record<string, unknown> {
  const tipo = req.headers.get('content-type')?.toLowerCase() ?? '';
  if (tipo.includes('application/x-www-form-urlencoded')) return parseFormBitrix(rawBody);
  return JSON.parse(rawBody) as Record<string, unknown>;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  // Só POST é contrato de webhook — os demais métodos não passam pelo
  // fluxo de auth (o provider nunca os envia; bling-webhook já faz o mesmo).
  if (req.method !== 'POST') return problem(req, 'METHOD_NOT_ALLOWED', 'method_not_allowed');

  // Kill-switch de entrada: desligar o Bitrix24 (INTEGRACOES_DESATIVADAS=bitrix24)
  // precisa cortar quem CHAMA a gente, não só quem a gente chama. Sem isto a
  // função segue aceitando webhook e gravando em bitrix_webhook_events.
  const inativa = respostaIntegracaoDesativada('bitrix24', corsHeaders);
  if (inativa) return inativa;

  try {
    const supabase = deps.supabase();

    // E-171: auth → rate limit → parse → validate, na ordem.
    // Prova de origem antes de qualquer escrita: HMAC (x-bitrix-signature) ou
    // x-webhook-token via helper; fallback para o application_token nativo que o
    // Bitrix24 envia no corpo quando o webhook de saída é criado com secret key.
    // Fail-closed: sem segredo configurado -> 503, sem credencial válida -> 401.
    const entrada = await webhookPipeline({
      req,
      corsHeaders,
      auth: async (rawBody) => {
        const auth = await authenticateWebhook(supabase, {
          provider: 'bitrix24',
          req,
          rawBody,
          corsHeaders,
        });
        if (auth.ok) return null; // Autenticado por header (HMAC ou token compartilhado).
        if (auth.reason !== 'missing_credential') return auth.response;

        const segredo = await resolveSecret(supabase, 'bitrix24');
        if (!segredo) return createErrorResponse('Webhook nao configurado', 503, undefined, req);
        let bruto: {
          auth?: { application_token?: string };
          data?: { auth?: { application_token?: string } };
        };
        try {
          bruto = parseCorpoBitrix(rawBody, req) as typeof bruto;
        } catch {
          return respostaJsonMalformado(corsHeaders);
        }
        // O token nativo pode vir no nível externo (v1) ou dentro de `data`
        // quando o corpo usa o envelope {contract_version, data} (v2).
        const applicationToken =
          bruto?.auth?.application_token ?? bruto?.data?.auth?.application_token;
        if (!applicationToken || !segredosIguais(applicationToken, segredo)) {
          return createErrorResponse('Token invalido', 401, undefined, req);
        }
        return null;
      },
      // 120 req/min por IP (defesa em profundidade após autenticação).
      rateLimit: rateLimitPorIp(supabase, { req, endpoint: 'bitrix24-webhook', corsHeaders }),
      parse: parseCorpoBitrix,
      validate: (payload) => {
        const bruto = payload as Record<string, unknown> | null;
        log.info('[bitrix24-webhook] Event received (aposentado):', {
          context: { args: [{ evento: bruto?.event, ts: bruto?.ts }] },
        });
        const v = validateVersionedContract(req, payload, {
          v1: Bitrix24WebhookSchema,
          v2: Bitrix24WebhookV2Schema,
          functionName: 'bitrix24-webhook',
        });
        return v.success ? { success: true, value: v } : v;
      },
    });
    if (!entrada.ok) return entrada.response;
    const rawBody = entrada.rawBody;
    const rawPayload = entrada.payload as Record<string, unknown>;
    const validation = entrada.validated;

    const payload = validation.data;

    const payloadSeguro = structuredClone(rawPayload);
    // Envelope v2: o id explícito do evento é metadado do transporte, não do
    // evento — persistir só ele faria v1 e v2 gerarem efeitos diferentes.
    if (rawPayload && typeof rawPayload === 'object') delete rawPayload.event_id;
    const authPayload = payloadSeguro.auth;
    if (authPayload && typeof authPayload === 'object') {
      delete (authPayload as Record<string, unknown>).application_token;
    }
    // Envelope v2: o token mora em data.auth — não persistir no evento.
    const authEnvelope = (payloadSeguro as { data?: { auth?: Record<string, unknown> } }).data
      ?.auth;
    if (authEnvelope && typeof authEnvelope === 'object') {
      delete authEnvelope.application_token;
    }
    const externalId =
      'event_id' in payload && typeof payload.event_id === 'string'
        ? payload.event_id
        : `${payload.event}:${payload.ts ?? (await sha256(rawBody))}`;
    // Fecha o registro sem processar: o evento entra em `webhooks_log` uma única
    // vez (idempotente) e já sai como processado, então o worker de retry não
    // tenta replays contra um endpoint aposentado.
    const { claim, failure } = await processWithIdempotency(
      supabase,
      { source: 'bitrix24', externalId, eventType: payload.event, payload: payloadSeguro },
      () => Promise.resolve()
    );
    if (failure) throw new Error(`Falha ao registrar webhook Bitrix24: ${failure.status}`);

    return new Response(
      JSON.stringify({
        success: true,
        duplicated: claim.alreadyProcessed,
        aposentado: true,
        message:
          'Integracao Bitrix24 aposentada: evento registrado em webhooks_log e nao processado. ' +
          'Os fluxos nativos estao em /registro-operacional.',
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          ...contractVersionHeaders(validation.version),
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    log.error('Erro bitrix24 webhook:', { error_message: mensagemErro(errMsg.slice(0, 100)) });
    return createErrorResponse(errMsg, 500, undefined, req);
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(
    withEdgeObservability('bitrix24-webhook', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
}
