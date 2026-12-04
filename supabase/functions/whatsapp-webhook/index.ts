import {
  WhatsappWebhookSchema,
  WhatsappWebhookV2Schema,
  corsHeaders,
  createErrorResponse,
} from '../_shared/validation.ts';
import {
  contractVersionHeaders,
  validateVersionedContract,
} from '../_shared/versioned-contract.ts';
import { authenticateWebhook } from '../_shared/webhook-auth.ts';
import { rateLimitPorIp, webhookPipeline } from '../_shared/webhook-pipeline.ts';
import { processWithIdempotency, RetryableError } from '../_shared/webhook-idempotency.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
const log = createLogger('whatsapp-webhook');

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

  try {
    const supabase = deps.supabase();

    // E-171: auth → rate limit → parse → validate (idempotência logo abaixo).
    // Prova de origem antes de qualquer escrita: HMAC (x-hub-signature-256 /
    // x-signature) ou x-webhook-token via helper. Fail-closed: sem segredo
    // configurado -> 503, sem credencial valida -> 401. Rate limit de
    // 120 req/min por IP (defesa em profundidade apos autenticacao).
    const entrada = await webhookPipeline({
      req,
      corsHeaders,
      auth: async (rawBody) => {
        const auth = await authenticateWebhook(supabase, {
          provider: 'whatsapp',
          req,
          rawBody,
          corsHeaders,
        });
        return auth.ok ? null : auth.response;
      },
      rateLimit: rateLimitPorIp(supabase, { req, endpoint: 'whatsapp-webhook', corsHeaders }),
      validate: (payload) => {
        const bruto = payload as Record<string, unknown> | null;
        log.info('[whatsapp-webhook] Event received:', {
          context: {
            args: [
              {
                evento: bruto?.event,
                messageId: bruto?.messageId,
                status: bruto?.status,
              },
            ],
          },
        });
        const v = validateVersionedContract(req, payload, {
          v1: WhatsappWebhookSchema,
          v2: WhatsappWebhookV2Schema,
          functionName: 'whatsapp-webhook',
        });
        return v.success ? { success: true, value: v } : v;
      },
    });
    if (!entrada.ok) return entrada.response;
    const rawBody = entrada.rawBody;
    const rawPayload = entrada.payload as Record<string, unknown>;
    const validation = entrada.validated;
    // E-169: chave extra não derruba o evento (schema .strip()), mas fica no log.
    if (validation.unknownKeys.length > 0) {
      log.warn('payload_unknown_keys', { context: { unknown_keys: validation.unknownKeys } });
    }

    const body = validation.data;
    // Payload variation depending on provider (WPPConnect, Meta, etc)
    const { event, messageId, status, from } = body;
    const externalId = messageId ?? (await sha256(rawBody));
    const { claim, failure } = await processWithIdempotency(
      supabase,
      { source: 'whatsapp', externalId, eventType: event, payload: body },
      async () => {
        if (messageId && status) {
          // 1. Atualizar status da mensagem: o id do provedor é modelado em
          // historico_cobranca (gravado por confirmar_envio_cobranca), não em
          // execucoes_cobranca (log de disparo, sem vínculo com o provedor).
          const { data: atualizadas, error: updateError } = await supabase
            .from('historico_cobranca')
            .update({
              status: status === 'read' ? 'lido' : status === 'delivered' ? 'entregue' : 'enviado',
              metadata: { ...rawPayload, updated_at: new Date().toISOString() },
            })
            .eq('provider_message_id', messageId)
            .select('id');
          // Erro real de banco (rede, permissão) é retentável; zero linhas é
          // terminal — nada grava provider_message_id hoje, então retry aqui só
          // entope o backoff até o DLQ.
          if (updateError)
            throw new RetryableError(`update historico_cobranca: ${updateError.message}`);
          if (!atualizadas || atualizadas.length === 0) {
            log.warn('status_sem_mensagem_correspondente', {
              context: { message_id: messageId, status },
            });
          }

          // 2. Se for resposta (reply), registrar na auditoria/notificações
          if (event === 'message') {
            const { data: exec } = await supabase
              .from('execucoes_cobranca')
              .select('empresa_id, conta_receber_id')
              .eq('destinatario', from)

              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();

            if (exec) {
              // conta_receber_id não é id de asaas_payments, então não cabe em
              // asaas_payment_id (FK -> asaas_payments.id): vai em details.
              const { error: auditError } = await supabase.from('asaas_audit_trail').insert({
                action: 'WHATSAPP_REPLY',
                details: { message: body.text, from, conta_receber_id: exec.conta_receber_id },
              });
              if (auditError)
                throw new RetryableError(`insert asaas_audit_trail: ${auditError.message}`);
            }
          }
        }
      }
    );
    if (claim.alreadyProcessed) {
      return new Response(JSON.stringify({ success: true, duplicated: true }), {
        headers: {
          ...corsHeaders,
          ...contractVersionHeaders(validation.version),
          'Content-Type': 'application/json',
        },
      });
    }
    if (failure) {
      return new Response(
        JSON.stringify({ success: false, will_retry: failure.willRetry, status: failure.status }),
        {
          headers: {
            ...corsHeaders,
            ...contractVersionHeaders(validation.version),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: {
        ...corsHeaders,
        ...contractVersionHeaders(validation.version),
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    log.error('Erro whatsapp webhook:', { error_message: mensagemErro(errMsg.slice(0, 100)) });
    return problem(req, 'INTERNAL', errMsg);
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(
    withEdgeObservability('whatsapp-webhook', async (req) => {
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
