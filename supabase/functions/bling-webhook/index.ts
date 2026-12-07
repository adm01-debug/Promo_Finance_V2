import {
  BlingWebhookSchema,
  BlingWebhookV2Schema,
  createErrorResponse,
} from '../_shared/validation.ts';
import {
  contractVersionHeaders,
  validateVersionedContract,
} from '../_shared/versioned-contract.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { authenticateWebhook } from '../_shared/webhook-auth.ts';
import { processWithIdempotency, RetryableError } from '../_shared/webhook-idempotency.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
import { criarAlertaBling } from './alertas.ts';

const log = createLogger('bling-webhook');

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return createErrorResponse('Method not allowed', 405, undefined, req);

  try {
    const supabase = deps.supabase();

    // A assinatura cobre o corpo bruto; autentique antes de qualquer parse,
    // rate limit persistido ou escrita com service_role.
    const rawBody = await req.text();
    const auth = await authenticateWebhook(supabase, {
      provider: 'bling',
      req,
      rawBody,
      corsHeaders,
    });
    if (!auth.ok) return auth.response;
    // Rate limit: 120 req/min por IP (webhook público — HMAC continua sendo defesa primária)
    const ip = (req.headers.get('x-forwarded-for') || '0.0.0.0').split(',')[0].trim();
    const rl = await checkRateLimit(supabase, {
      endpoint: 'bling-webhook',
      ip,
      limit: 120,
      windowSeconds: 60,
      userAgent: req.headers.get('user-agent'),
      failureMode: 'closed',
    });
    if (rl.unavailable) {
      return problem(req, 'UPSTREAM_ERROR', 'rate_limit_indisponivel', undefined, undefined, 503, {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Retry-After': '1',
      });
    }
    if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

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
    log.info('Bling webhook recebido', { context: { args: [{ authMode: auth.mode }] } });
    const validation = validateVersionedContract(req, body, {
      v1: BlingWebhookSchema,
      v2: BlingWebhookV2Schema,
      functionName: 'bling-webhook',
    });
    if (!validation.success) {
      return validation.response;
    }

    const payload = validation.data;
    const eventType = payload.event || 'unknown';
    const module = payload.module || 'unknown';
    const resourceId = payload.data?.id?.toString() || null;
    const retries = payload.retries || 0;

    const externalId =
      payload.eventId ?? (resourceId ? `${module}:${resourceId}:${eventType}` : null);
    const { claim, failure } = await processWithIdempotency(
      supabase,
      { source: 'bling', externalId, eventType, payload, maxAttempts: Math.max(5, retries + 1) },
      async () => {
        const _t0 = Date.now();
        try {
          switch (module) {
            case 'Pedido de Venda':
              await processPedidoEvent(supabase, eventType, payload.data);
              break;

            case 'Nota Fiscal':
            case 'NF-e':
              await processNFeEvent(supabase, eventType, payload.data);
              break;

            case 'Contas a Receber':
              await processContaReceberEvent(supabase, eventType, payload.data);
              break;

            case 'Contas a Pagar':
              await processContaPagarEvent(supabase, eventType, payload.data);
              break;

            case 'Contatos':
              await processContatoEvent(supabase, eventType, payload.data);
              break;

            case 'Produtos':
              await processProdutoEvent(supabase, eventType, payload.data);
              break;

            case 'Estoques':
              await processEstoqueEvent(supabase, eventType, payload.data);
              break;

            default:
              log.info(`Unhandled module: ${module}`);
          }
        } catch (processError) {
          throw new RetryableError(
            processError instanceof Error ? processError.message : 'Erro ao processar evento'
          );
        }
      }
    );
    if (claim.alreadyProcessed) {
      return new Response(JSON.stringify({ ok: true, duplicated: true }), {
        status: 200,
        headers: {
          ...corsHeaders,
          ...contractVersionHeaders(validation.version),
          'Content-Type': 'application/json',
        },
      });
    }
    if (failure) {
      return new Response(
        JSON.stringify({ ok: false, will_retry: failure.willRetry, status: failure.status }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            ...contractVersionHeaders(validation.version),
            'Content-Type': 'application/json',
          },
        }
      );
    }
    return new Response(JSON.stringify({ ok: true, processed: true }), {
      status: 200,
      headers: {
        ...corsHeaders,
        ...contractVersionHeaders(validation.version),
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    log.error('Bling webhook error:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    return problem(req, 'INTERNAL', error instanceof Error ? error.message : 'Internal error');
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(
    withEdgeObservability('bling-webhook', async (req) => {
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

// --- Event Processors ---

async function processPedidoEvent(supabase: any, event: string, data: any) {
  const situacao = data?.situacao?.id;
  const pedidoId = data?.id;

  if (event === 'situacao:alterada' && situacao) {
    const situacaoNames: Record<number, string> = {
      6: 'Em aberto',
      9: 'Atendido',
      12: 'Cancelado',
      15: 'Em andamento',
    };

    const nome = situacaoNames[situacao] || `Situação ${situacao}`;
    const prioridade = situacao === 12 ? 'alta' : 'media';

    await criarAlertaBling(supabase, {
      tipo: 'bling_pedido',
      titulo: `Pedido Bling #${pedidoId} → ${nome}`,
      mensagem: `O pedido #${pedidoId} no Bling teve sua situação alterada para "${nome}".`,
      prioridade,
      entidade_tipo: 'bling_pedido',
      entidade_id: String(pedidoId),
      acao_url: '/notas-fiscais', // Gap #7: fixed from /bling
    });
  }
}

async function processNFeEvent(supabase: any, event: string, data: any) {
  const nfeId = data?.id;

  if (event === 'autorizacao_sefaz' || event === 'emissao') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_nfe',
      titulo: `NF-e Bling #${nfeId} ${event === 'autorizacao_sefaz' ? 'autorizada' : 'emitida'}`,
      mensagem: `A NF-e #${nfeId} foi ${event === 'autorizacao_sefaz' ? 'autorizada pelo SEFAZ' : 'emitida'} no Bling.`,
      prioridade: 'baixa',
      entidade_tipo: 'bling_nfe',
      entidade_id: String(nfeId),
      acao_url: '/notas-fiscais', // Gap #7: fixed
    });
  }

  if (event === 'cancelamento') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_nfe',
      titulo: `NF-e Bling #${nfeId} cancelada`,
      mensagem: `A NF-e #${nfeId} foi cancelada no Bling.`,
      prioridade: 'alta',
      entidade_tipo: 'bling_nfe',
      entidade_id: String(nfeId),
      acao_url: '/notas-fiscais', // Gap #7: fixed
    });
  }
}

async function processContaReceberEvent(supabase: any, event: string, data: any) {
  if (event === 'baixa') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_financeiro',
      titulo: `Recebimento registrado no Bling`,
      mensagem: `Uma conta a receber (ID: ${data?.id}) teve baixa registrada no Bling.`,
      prioridade: 'baixa',
      entidade_tipo: 'bling_conta_receber',
      entidade_id: String(data?.id),
      acao_url: '/notas-fiscais', // Gap #7: fixed
    });
  }
}

async function processContaPagarEvent(supabase: any, event: string, data: any) {
  if (event === 'baixa') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_financeiro',
      titulo: `Pagamento registrado no Bling`,
      mensagem: `Uma conta a pagar (ID: ${data?.id}) teve baixa registrada no Bling.`,
      prioridade: 'baixa',
      entidade_tipo: 'bling_conta_pagar',
      entidade_id: String(data?.id),
      acao_url: '/notas-fiscais', // Gap #7: fixed
    });
  }
}

// Gap #11: Real sync for Contato events
async function processContatoEvent(supabase: any, event: string, data: any) {
  const contatoId = data?.id;
  if (!contatoId) return;

  if (event === 'incluir' || event === 'alterar') {
    const nome = data?.nome || data?.nomeFantasia || '';

    if (nome) {
      // Não atualizamos `clientes` por CPF/CNPJ aqui: o payload não traz
      // contexto de empresa e uma busca global pode escrever no tenant errado.
      // A sincronização multiempresa precisa de vínculo explícito por empresa.

      // Always create an alert
      await criarAlertaBling(supabase, {
        tipo: 'bling_contato',
        titulo: `Contato ${event === 'incluir' ? 'criado' : 'atualizado'} no Bling`,
        mensagem: `O contato "${nome}" (ID: ${contatoId}) foi ${event === 'incluir' ? 'incluído' : 'alterado'} no Bling.`,
        prioridade: 'baixa',
        entidade_tipo: 'bling_contato',
        entidade_id: String(contatoId),
        acao_url: '/notas-fiscais',
      });
    }
  }

  if (event === 'excluir') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_contato',
      titulo: `Contato excluído no Bling`,
      mensagem: `O contato (ID: ${contatoId}) foi excluído no Bling.`,
      prioridade: 'media',
      entidade_tipo: 'bling_contato',
      entidade_id: String(contatoId),
      acao_url: '/notas-fiscais',
    });
  }
}

// Gap #11: Real sync for Produto events
async function processProdutoEvent(supabase: any, event: string, data: any) {
  const produtoId = data?.id;
  if (!produtoId) return;

  const nome = data?.nome || data?.descricao || '';
  const sku = data?.codigo || '';

  if (event === 'incluir' || event === 'alterar') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_produto',
      titulo: `Produto ${event === 'incluir' ? 'criado' : 'atualizado'} no Bling`,
      mensagem: `O produto "${nome || 'sem nome'}" (SKU: ${sku || 'N/A'}, ID: ${produtoId}) foi ${event === 'incluir' ? 'incluído' : 'alterado'} no Bling.`,
      prioridade: 'baixa',
      entidade_tipo: 'bling_produto',
      entidade_id: String(produtoId),
      acao_url: '/notas-fiscais',
    });
  }

  if (event === 'excluir') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_produto',
      titulo: `Produto excluído no Bling`,
      mensagem: `O produto (ID: ${produtoId}) foi excluído no Bling.`,
      prioridade: 'media',
      entidade_tipo: 'bling_produto',
      entidade_id: String(produtoId),
      acao_url: '/notas-fiscais',
    });
  }
}

async function processEstoqueEvent(supabase: any, event: string, data: any) {
  if (event === 'saldo_abaixo_minimo') {
    await criarAlertaBling(supabase, {
      tipo: 'bling_estoque',
      titulo: `Estoque mínimo atingido no Bling`,
      mensagem: `O produto (ID: ${data?.id}) atingiu o estoque mínimo no Bling. Verificar necessidade de reposição.`,
      prioridade: 'alta',
      entidade_tipo: 'bling_produto',
      entidade_id: String(data?.id),
      acao_url: '/notas-fiscais', // Gap #7: fixed
    });
  }
}
