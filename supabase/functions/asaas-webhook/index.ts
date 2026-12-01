import {
  createErrorResponse,
  AsaasWebhookSchema,
  AsaasWebhookV2Schema,
} from '../_shared/validation.ts';
import {
  contractVersionHeaders,
  validateVersionedContract,
} from '../_shared/versioned-contract.ts';
import { createLogger } from '../_shared/logger.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { processWithIdempotency, RetryableError } from '../_shared/webhook-idempotency.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { segredosIguais } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';

const logger = createLogger('asaas-webhook');

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  const startTime = Date.now();
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  // E-166: o Asaas só envia POST; outro método não passa pelo token nem pelo banco.
  if (req.method !== 'POST') {
    return problem(req, 'METHOD_NOT_ALLOWED', 'Use POST neste endpoint.');
  }

  const correlation_id = crypto.randomUUID();
  const ip_origem = req.headers.get('x-forwarded-for') || 'desconhecido';

  try {
    const WEBHOOK_TOKEN = deps.env('ASAAS_WEBHOOK_TOKEN');
    if (!WEBHOOK_TOKEN) {
      logger.error('ASAAS_WEBHOOK_TOKEN não configurado — rejeitando webhook', { correlation_id });
      return createErrorResponse('Webhook não configurado', 503, undefined, req);
    }
    const receivedToken = req.headers.get('asaas-access-token');
    if (!segredosIguais(receivedToken, WEBHOOK_TOKEN)) {
      logger.error('Token de webhook inválido', { ip_origem, correlation_id });
      return createErrorResponse('Token inválido', 403, undefined, req);
    }

    const rawBody = await req.text();
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return createValidationErrorResponse(
        [
          {
            path: '$',
            message: 'JSON malformado',
            code: 'invalid_json',
          },
        ],
        corsHeaders
      );
    }
    const validation = validateVersionedContract(req, body, {
      v1: AsaasWebhookSchema,
      v2: AsaasWebhookV2Schema,
      functionName: 'asaas-webhook',
    });
    if (!validation.success) {
      return validation.response;
    }
    // E-169: chave extra não derruba o evento (schema .strip()), mas fica no log.
    if (validation.unknownKeys.length > 0) {
      logger.warn('Chaves desconhecidas no payload', {
        correlation_id,
        unknown_keys: validation.unknownKeys,
      });
    }
    const { event, payment, transfer } = validation.data;

    const supabase = deps.supabase();

    // Rate limit defensivo (defesa em profundidade — token continua sendo a defesa primária).
    const rl = await checkRateLimit(supabase, {
      endpoint: 'asaas-webhook',
      ip: ip_origem.split(',')[0].trim(),
      limit: 120,
      windowSeconds: 60,
      userAgent: req.headers.get('user-agent'),
    });
    if (!rl.allowed) {
      logger.warn('Rate limit atingido', { ip_origem, correlation_id });
      return rateLimitResponse(rl, corsHeaders);
    }

    // Idempotência atômica + reprocessamento seguro
    const externalId: string | null =
      validation.data.id ||
      (payment?.id ? `payment:${payment.id}:${event}` : null) ||
      (transfer?.id ? `transfer:${transfer.id}:${event}` : null) ||
      null;

    const { claim, failure } = await processWithIdempotency(
      supabase,
      { source: 'asaas', externalId, eventType: event, payload: body, maxAttempts: 5 },
      async () => {
        // 1. Cobranças
        if (payment) {
          const { data: localPayment, error: selErr } = await supabase
            .from('asaas_payments')
            .select('id, status, asaas_id, conta_receber_id, valor')
            .eq('asaas_id', payment.id)
            .maybeSingle();
          if (selErr) throw new RetryableError(`select asaas_payments: ${selErr.message}`);

          if (localPayment) {
            const statusMap: Record<string, string> = {
              PAYMENT_RECEIVED: 'RECEIVED',
              PAYMENT_CONFIRMED: 'CONFIRMED',
              PAYMENT_OVERDUE: 'OVERDUE',
              PAYMENT_DELETED: 'CANCELLED',
              PAYMENT_REFUNDED: 'REFUNDED',
              PAYMENT_CHARGEBACK_REQUESTED: 'CHARGEBACK',
            };
            const newStatus = statusMap[event] || payment.status;
            if (newStatus !== localPayment.status) {
              const { error: updErr } = await supabase
                .from('asaas_payments')
                .update({ status: newStatus, updated_at: new Date().toISOString() })
                .eq('id', localPayment.id);
              if (updErr) throw new RetryableError(`update asaas_payments: ${updErr.message}`);

              await supabase.from('asaas_audit_trail').insert({
                // A coluna é asaas_payment_id (FK -> asaas_payments.id); com
                // `payment_id` o INSERT era recusado e nenhum evento de webhook
                // do Asaas ficava registrado.
                asaas_payment_id: localPayment.id,
                action: 'WEBHOOK_PAYMENT',
                previous_status: localPayment.status,
                new_status: newStatus,
                details: { event, message: `Status alterado via Webhook: ${event}` },
              });

              // Baixa automática: cobrança confirmada/recebida no Asaas dá
              // baixa na conta a receber vinculada (idempotente — só avança
              // se ainda não estiver 'pago'/'cancelado').
              if (
                (newStatus === 'RECEIVED' || newStatus === 'CONFIRMED') &&
                localPayment.conta_receber_id
              ) {
                const { error: baixaErr } = await supabase
                  .from('contas_receber')
                  .update({
                    status: 'pago',
                    data_recebimento: new Date().toISOString().slice(0, 10),
                    valor_recebido: localPayment.valor,
                  })
                  .eq('id', localPayment.conta_receber_id)
                  .neq('status', 'pago')
                  .neq('status', 'cancelado');
                if (baixaErr) {
                  throw new RetryableError(`baixa contas_receber: ${baixaErr.message}`);
                }
              }
            }
          }
        }

        // 2. Transferências
        if (transfer) {
          const { data: localTransfer, error: selErr } = await supabase
            .from('asaas_transfers')
            .select('id, status, asaas_id')
            .eq('asaas_id', transfer.id)
            .maybeSingle();
          if (selErr) throw new RetryableError(`select asaas_transfers: ${selErr.message}`);

          if (localTransfer) {
            const map: Record<string, string> = {
              TRANSFER_DONE: 'DONE',
              TRANSFER_CANCELLED: 'CANCELLED',
              TRANSFER_FAILED: 'FAILED',
            };
            const newStatus = map[event] || transfer.status;
            if (newStatus !== localTransfer.status) {
              const { error: updErr } = await supabase
                .from('asaas_transfers')
                .update({
                  status: newStatus,
                  updated_at: new Date().toISOString(),
                  transaction_receipt_url: transfer.transactionReceiptUrl || null,
                })
                .eq('id', localTransfer.id);
              if (updErr) throw new RetryableError(`update asaas_transfers: ${updErr.message}`);

              await supabase.from('asaas_audit_trail').insert({
                action: 'WEBHOOK_TRANSFER',
                details: {
                  transfer_id: localTransfer.id,
                  event,
                  previous_status: localTransfer.status,
                  new_status: newStatus,
                  message: `Transferência alterada via Webhook: ${event}`,
                },
              });
            }
          }
        }
      }
    );

    if (claim.alreadyProcessed) {
      logger.info('Webhook Asaas já processado (idempotência)', {
        correlation_id,
        external_id: externalId,
      });
      return new Response(JSON.stringify({ success: true, duplicated: true }), {
        headers: {
          ...corsHeaders,
          ...contractVersionHeaders(validation.version),
          'Content-Type': 'application/json',
        },
      });
    }

    if (failure) {
      logger.warn('Webhook Asaas falhou; reagendado ou movido ao DLQ', {
        correlation_id,
        status: failure.status,
        will_retry: failure.willRetry,
        next_retry_at: failure.nextRetryAt,
        dlq_id: failure.dlqId,
        duration_ms: Date.now() - startTime,
      });
      // Devolvemos 200 para o Asaas não retransmitir — nosso retry é interno.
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
    logger.error('Erro fatal no webhook Asaas', {
      correlation_id,
      error: (error as Error).message,
      duration_ms: Date.now() - startTime,
    });
    return problem(req, 'INTERNAL', (error as Error).message);
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('asaas-webhook', handler));
}
