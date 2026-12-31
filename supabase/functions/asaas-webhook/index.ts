import { chaveAsaasDaEmpresa } from '../_shared/asaas-conta.ts';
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
import { rateLimitPorIp, webhookPipeline } from '../_shared/webhook-pipeline.ts';
import { processWithIdempotency, RetryableError } from '../_shared/webhook-idempotency.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
import { segredosIguais } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { confirmarComprovantePix } from '../_shared/comprovante-transferencia.ts';

const logger = createLogger('asaas-webhook');

/** Status local equivalente ao evento; `null` quando o evento não é de baixa. */
function newStatusEfetivo(event: string, status?: string): string | null {
  const statusMap: Record<string, string> = {
    PAYMENT_RECEIVED: 'RECEIVED',
    PAYMENT_CONFIRMED: 'CONFIRMED',
    PAYMENT_OVERDUE: 'OVERDUE',
    PAYMENT_DELETED: 'CANCELLED',
    PAYMENT_REFUNDED: 'REFUNDED',
    PAYMENT_CHARGEBACK_REQUESTED: 'CHARGEBACK',
  };
  // Só baixa interessa para o órfão: dinheiro que entrou e não tem título.
  const mapeado = statusMap[event] ?? status ?? null;
  return mapeado === 'RECEIVED' || mapeado === 'CONFIRMED' ? mapeado : null;
}

const TIPO_ASAAS: Record<string, string> = {
  BOLETO: 'boleto',
  PIX: 'pix',
  CREDIT_CARD: 'credit_card',
  DEBIT_CARD: 'debit_card',
};

function tipoAsaas(billingType?: string): string | null {
  return billingType ? (TIPO_ASAAS[billingType] ?? null) : null;
}

/** Dia em que o dinheiro caiu na conta. `creditDate` não está no contrato comum: vem do corpo do aviso. */
function diaDoCredito(corpo: unknown, pagoEm?: string): string | undefined {
  const credito = (corpo as { payment?: { creditDate?: unknown } } | null)?.payment?.creditDate;
  return typeof credito === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(credito) ? credito : pagoEm;
}

function dataDeHoje(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Empresa (obrigatória em `asaas_payments`) e cliente local do pagamento órfão.
 * O Asaas manda o código dele (`cus_…`); a coluna guarda o id de `asaas_customers`.
 * Sem cliente cadastrado, só assume a empresa quando há uma única ativa.
 */
async function donoDoPagamentoOrfao(
  supabase: ReturnType<DepsServico['supabase']>,
  clienteAsaas?: string
): Promise<{ empresaId: string; clienteAsaasId: string | null } | null> {
  if (clienteAsaas) {
    const { data, error } = await supabase
      .from('asaas_customers')
      .select('id, empresa_id')
      .eq('asaas_id', clienteAsaas)
      .maybeSingle();
    if (error) throw new RetryableError(`select asaas_customers: ${error.message}`);
    if (data) return { empresaId: data.empresa_id, clienteAsaasId: data.id };
  }
  const { data: ativas, error } = await supabase
    .from('empresas')
    .select('id')
    .eq('ativo', true)
    .limit(2);
  if (error) throw new RetryableError(`select empresas: ${error.message}`);
  return ativas?.length === 1 ? { empresaId: ativas[0].id, clienteAsaasId: null } : null;
}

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
    let cliente: ReturnType<DepsServico['supabase']> | undefined;
    const db = () => (cliente ??= deps.supabase());

    // E-171: auth → rate limit → parse → validate (idempotência logo abaixo).
    const entrada = await webhookPipeline({
      req,
      corsHeaders,
      auth: async () => {
        const WEBHOOK_TOKEN = deps.env('ASAAS_WEBHOOK_TOKEN');
        if (!WEBHOOK_TOKEN) {
          logger.error('ASAAS_WEBHOOK_TOKEN não configurado — rejeitando webhook', {
            correlation_id,
          });
          return createErrorResponse('Webhook não configurado', 503, undefined, req);
        }
        const receivedToken = req.headers.get('asaas-access-token');
        if (!segredosIguais(receivedToken, WEBHOOK_TOKEN)) {
          logger.error('Token de webhook inválido', { ip_origem, correlation_id });
          return createErrorResponse('Token inválido', 403, undefined, req);
        }
        return null;
      },
      // Defesa em profundidade — o token continua sendo a defesa primária.
      rateLimit: rateLimitPorIp(db, {
        req,
        endpoint: 'asaas-webhook',
        corsHeaders,
        ipPadrao: 'desconhecido',
        aoBloquear: () => logger.warn('Rate limit atingido', { ip_origem, correlation_id }),
      }),
      validate: (payload) => {
        const v = validateVersionedContract(req, payload, {
          v1: AsaasWebhookSchema,
          v2: AsaasWebhookV2Schema,
          functionName: 'asaas-webhook',
        });
        return v.success ? { success: true, value: v } : v;
      },
    });
    if (!entrada.ok) return entrada.response;
    const body = entrada.payload;
    const validation = entrada.validated;
    // E-169: chave extra não derruba o evento (schema .strip()), mas fica no log.
    if (validation.unknownKeys.length > 0) {
      logger.warn('Chaves desconhecidas no payload', {
        correlation_id,
        unknown_keys: validation.unknownKeys,
      });
    }
    const { event, payment, transfer } = validation.data;

    const supabase = db();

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
                .update({
                  status: newStatus,
                  updated_at: new Date().toISOString(),
                  // Com o crédito vêm a tarifa e o dia: o banco lança os dois no caixa.
                  ...(newStatus === 'RECEIVED' && {
                    ...(payment.netValue != null && { valor_liquido: payment.netValue }),
                    ...(diaDoCredito(body, payment.paymentDate) && {
                      data_pagamento: diaDoCredito(body, payment.paymentDate),
                    }),
                  }),
                })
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
          } else if (newStatusEfetivo(event, payment.status)) {
            // COB-06: pagamento que existe no Asaas e não existe localmente.
            // Antes o evento era dado como processado e o dinheiro sumia. Agora
            // vira registro local, sem conta a receber vinculada, e fica na
            // trilha de auditoria para conciliação manual.
            const statusOrfao = newStatusEfetivo(event, payment.status);
            const dono = await donoDoPagamentoOrfao(supabase, payment.customer);
            if (!dono) {
              // Não é retentável: repetir não descobre a empresa. O evento vai ao
              // DLQ com o payload inteiro, para alguém identificar o cliente.
              throw new Error(
                `pagamento ${payment.id} sem título: cliente ${payment.customer ?? 'ausente'} não cadastrado e empresa indefinida`
              );
            }
            const { data: orfao, error: insErr } = await supabase
              .from('asaas_payments')
              .insert({
                empresa_id: dono.empresaId,
                asaas_id: payment.id,
                asaas_customer_id: dono.clienteAsaasId,
                descricao:
                  payment.description ??
                  `Pagamento Asaas ${payment.id} recebido sem título local (evento ${event})`,
                tipo: tipoAsaas(payment.billingType),
                valor: payment.value ?? 0,
                valor_liquido: payment.netValue ?? null,
                data_vencimento: payment.dueDate ?? dataDeHoje(),
                data_pagamento:
                  payment.paymentDate ?? payment.confirmedDate ?? payment.clientPaymentDate ?? null,
                status: statusOrfao,
                link_fatura: payment.invoiceUrl ?? null,
                link_boleto: payment.bankSlipUrl ?? null,
                // O número do título vai para a coluna que a tela lê (`nosso_numero`).
                nosso_numero: payment.invoiceNumber ?? null,
                metadata: {
                  origem: 'webhook_sem_titulo',
                  evento: event,
                  cliente_asaas: payment.customer ?? null,
                  referencia_externa: payment.externalReference ?? null,
                  numero_fatura: payment.invoiceNumber ?? null,
                },
              })
              .select('id')
              .maybeSingle();
            // 23505 = corrida de dois webhooks do mesmo pagamento; o outro já inseriu.
            if (insErr && insErr.code !== '23505') {
              throw new RetryableError(`insert asaas_payments órfão: ${insErr.message}`);
            }
            if (!insErr) {
              const { error: trilhaErr } = await supabase.from('asaas_audit_trail').insert({
                asaas_payment_id: orfao?.id ?? null,
                action: 'WEBHOOK_PAYMENT_SEM_TITULO',
                new_status: statusOrfao,
                details: {
                  event,
                  asaas_id: payment.id,
                  external_reference: payment.externalReference ?? null,
                  valor: payment.value ?? null,
                  alerta:
                    'Pagamento recebido no Asaas sem conta a receber vinculada — conciliar manualmente.',
                },
              });
              // O pagamento já está gravado; repetir o evento não recriaria a trilha.
              if (trilhaErr) {
                logger.error('Trilha do pagamento sem título não gravada', {
                  correlation_id,
                  asaas_id: payment.id,
                  erro: trilhaErr.message,
                });
              }
            }
            logger.warn('Pagamento Asaas sem título local — registrado como órfão', {
              correlation_id,
              asaas_id: payment.id,
              event,
            });
          }
        }

        // 2. Transferências
        if (transfer) {
          const { data: localTransfer, error: selErr } = await supabase
            .from('asaas_transfers')
            .select('id, status, asaas_id, empresa_id')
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

            // RB-012: banco confirmou (DONE) → comprovante oficial + `pagamento.efetuado`.
            // Roda também quando o status já era DONE: é o que faz o reenvio do
            // webhook concluir um comprovante que falhou na tentativa anterior.
            if (newStatus === 'DONE') {
              const comprovante = await confirmarComprovantePix(
                supabase,
                { id: localTransfer.id },
                {
                  apiKey: chaveAsaasDaEmpresa(localTransfer.empresa_id, deps.env) ?? undefined,
                  exigirConsulta: true,
                }
              );
              if (!comprovante.ok) {
                const msg = `comprovante do pagamento ${localTransfer.id}: ${comprovante.motivo}`;
                // Retentável volta à fila do webhook; o resto vai ao DLQ para alguém olhar.
                if (comprovante.retentavel) throw new RetryableError(msg);
                throw new Error(msg);
              }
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
    // etapa 200: o detalhe do Postgres fica no log acima; a resposta carrega
    // só uma frase estável (a função é pública, verify_jwt=false).
    return problem(req, 'INTERNAL', 'Erro interno ao processar o webhook Asaas.');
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
