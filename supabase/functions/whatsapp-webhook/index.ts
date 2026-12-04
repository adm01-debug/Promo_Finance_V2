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
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
const log = createLogger('whatsapp-webhook');

/** E104: ordem de progresso do status. Um evento nunca regride o estado. */
export const PROGRESSO_WHATSAPP = ['enviado', 'entregue', 'lido'] as const;
export type EstadoWhatsapp = (typeof PROGRESSO_WHATSAPP)[number];

/**
 * Evento do provedor → estado local. O que o mapa não conhece (evento
 * atrasado, status novo do provedor) não é progresso e não grava status.
 * Antes, o encadeado gravava 'enviado' para qualquer status desconhecido.
 */
export function estadoPorEvento(status: string | undefined): EstadoWhatsapp | null {
  if (status === 'read') return 'lido';
  if (status === 'delivered') return 'entregue';
  return status ? 'enviado' : null;
}

/**
 * Tabela que carrega o status da mensagem. A confirmação de envio passa por
 * RPC (historico_cobranca, etapa 102); `execucoes_cobranca` fica acessível
 * por env para rollback sem deploy. Ler a primeira coluna que responde.
 */
export async function tabelaStatusAlvo(
  supabase: SupabaseClient,
  messageId: string
): Promise<'historico_cobranca' | 'execucoes_cobranca' | null> {
  const { data: historico, error } = await supabase
    .from('historico_cobranca')
    .select('id')
    .eq('provider_message_id', messageId)
    .limit(1);
  if (error) throw new RetryableError(`select historico_cobranca: ${error.message}`);
  if (historico && historico.length > 0) return 'historico_cobranca';

  const { data: execucao, error: execucaoError } = await supabase
    .from('execucoes_cobranca')
    .select('id')
    .eq('provider_message_id', messageId)
    .limit(1);
  if (execucaoError)
    throw new RetryableError(`select execucoes_cobranca: ${execucaoError.message}`);
  return execucao && execucao.length > 0 ? 'execucoes_cobranca' : null;
}

/** Estados anteriores ao alvo — os únicos que a transição pode substituir. */
export function estadosAnteriores(alvo: EstadoWhatsapp): EstadoWhatsapp[] {
  return PROGRESSO_WHATSAPP.slice(0, PROGRESSO_WHATSAPP.indexOf(alvo));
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
          const avancar = estadoPorEvento(status);
          if (!avancar) {
            // E104: evento atrasado ou status novo do provedor não é progresso.
            log.warn('whatsapp_status_desconhecido', {
              context: { message_id: messageId, status },
            });
          } else {
            // 1. Atualizar status na fila ou execuções
            const tabela = await tabelaStatusAlvo(supabase, messageId);
            if (tabela) {
              const { error: updateError } = await supabase
                .from(tabela)
                .update({
                  status: avancar,
                  metadata: { ...rawPayload, updated_at: new Date().toISOString() },
                })
                // Só avança: um 'delivered' atrasado não rebaixa 'lido'.
                .in('status', estadosAnteriores(avancar))
                .eq('provider_message_id', messageId);
              if (updateError) throw new RetryableError(`update ${tabela}: ${updateError.message}`);
            }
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
