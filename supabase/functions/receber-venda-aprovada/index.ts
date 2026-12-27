// Edge Function: receber-venda-aprovada
// Recebe do Promo Champions a venda aprovada (evento `pedido.criado`) e abre o
// título em `contas_receber`. É o salto que fecha a esteira do ADR-0005:
// Gifts (orçamento) -> Champions (aprovação) -> Financeiro (dinheiro).
//
// Envelope (idêntico ao `supply-dispatch` do Champions, que também entrega no
// Supply; um único formato de webhook no ecossistema):
//   headers: x-webhook-signature: sha256=<hex HMAC do corpo cru>
//   body:    { event, correlation_key, payload }
//   secret:  CHAMPIONS_VENDA_WEBHOOK_SECRET
//
// verify_jwt=false (chamada máquina-a-máquina): o guard é a assinatura HMAC.
//
// Idempotência: `contas_receber.referencia_externa` guarda `venda:<os_id>:<event>`.
// Reenvio do dispatcher devolve 200 com `idempotent_replay: true` e o mesmo id,
// nunca um segundo título.

import { createLogger } from '../_shared/observability.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { segredosIguais } from '../_shared/auth-guard.ts';
import { type DepsServico, depsServicoPadrao } from '../_shared/handler-deps.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { validateVersionedContract } from '../_shared/versioned-contract.ts';
import { contratoVenda } from '../_shared/venda/schemas.ts';
import {
  chaveIdempotencia,
  dataVencimento,
  descricaoDoTitulo,
  valorDoTitulo,
} from '../_shared/venda/regras.ts';

const MAX_BODY_BYTES = 64 * 1024;

async function hmacHex(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function responder(
  req: Request,
  status: number,
  body: unknown,
  extras: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersPara(req), ...extras, 'Content-Type': 'application/json' },
  });
}

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeadersPara(req) });
  }
  if (req.method !== 'POST') {
    return responder(req, 405, { ok: false, error: 'method_not_allowed' });
  }

  const logger = createLogger('receber-venda-aprovada', getRequestId(req));
  const t0 = Date.now();

  const secret = deps.env('CHAMPIONS_VENDA_WEBHOOK_SECRET');
  if (!secret) {
    logger.error('secret_missing', {
      error_message: 'CHAMPIONS_VENDA_WEBHOOK_SECRET ausente',
    });
    await logger.flush();
    // Fail-closed: sem segredo configurado não aceita nada.
    return responder(req, 503, { ok: false, error: 'secret_not_configured' });
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return responder(req, 413, { ok: false, error: 'payload_too_large' });
  }

  const header = req.headers.get('x-webhook-signature') ?? '';
  if (!header) {
    return responder(req, 401, { ok: false, error: 'hmac_missing' });
  }
  const esperado = await hmacHex(secret, rawBody);
  const recebido = (header.startsWith('sha256=') ? header.slice(7) : header).toLowerCase();
  if (!segredosIguais(esperado, recebido)) {
    logger.warn('hmac_mismatch', { status_code: 401 });
    await logger.flush();
    return responder(req, 401, { ok: false, error: 'hmac_mismatch' });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    // E-165: corpo ilegível cai no mesmo envelope de validação (422).
    return createValidationErrorResponse(
      [{ path: '$', message: 'JSON inválido', code: 'invalid_json' }],
      corsHeadersPara(req),
      'Payload inválido'
    );
  }

  // v1 (padrão, descontinuada) e v2; o resto da função só enxerga a v2.
  const validation = validateVersionedContract(req, parsed, contratoVenda);
  if (!validation.success) return validation.response;
  const versao = validation.headers;

  const { correlation_key, payload } = validation.data;
  const idPedido = payload.os_id;
  const numeroPedido = payload.os_number ?? payload.pedido_numero ?? payload.order_number ?? null;
  const referencia = chaveIdempotencia(idPedido, validation.data.event);
  const admin = deps.supabase();
  const valor = valorDoTitulo(payload);
  const vencimento = dataVencimento(payload);

  // Reenvio do dispatcher: devolve o título que já existe, não cria outro.
  const { data: existente, error: erroConsulta } = await admin
    .from('contas_receber')
    .select('id, valor, data_vencimento, status')
    .eq('referencia_externa', referencia)
    .maybeSingle();
  if (erroConsulta) {
    logger.error('consulta_falhou', { error_message: erroConsulta.message });
    await logger.flush();
    return responder(req, 500, { ok: false, error: 'query_failed' }, versao);
  }
  if (existente) {
    // Reenvio legítimo: o pedido mudou de valor ou de vencimento antes do
    // pagamento. Título ainda pendente acompanha; título já recebido (ou em
    // qualquer outro status) não é tocado — depois do recebimento o Finance é
    // a verdade, não o Champions.
    if (existente.status === 'pendente') {
      const mudou = Number(existente.valor) !== valor || existente.data_vencimento !== vencimento;
      if (mudou) {
        const { error: erroUpdate } = await admin
          .from('contas_receber')
          .update({ valor, data_vencimento: vencimento })
          .eq('id', existente.id);
        if (erroUpdate) {
          logger.error('update_falhou', { error_message: erroUpdate.message });
          await logger.flush();
          return responder(req, 500, { ok: false, error: 'update_failed' }, versao);
        }
        logger.info('titulo_pendente_atualizado', { status_code: 200 });
        await logger.flush();
        return responder(
          req,
          200,
          {
            ok: true,
            status: 'updated',
            conta_receber_id: existente.id,
            correlation_key,
          },
          versao
        );
      }
    }
    logger.info('idempotent_replay', { status_code: 200 });
    await logger.flush();
    return responder(
      req,
      200,
      {
        ok: true,
        status: 'idempotent_replay',
        conta_receber_id: existente.id,
        correlation_key,
      },
      versao
    );
  }

  // Vincula ao cadastro do Finance quando o CNPJ já existe lá. `empresa_id` vem
  // junto: sem ele o título nasce fora do tenant e a RLS esconde o registro de
  // todo mundo (contas_receber.empresa_id é nullable).
  let clienteId: string | null = null;
  let empresaId: string | null = null;
  const cnpj = (payload.cnpj ?? payload.cliente?.cnpj ?? '').replace(/\D/g, '');
  if (cnpj) {
    const { data } = await admin
      .from('clientes')
      .select('id, empresa_id')
      .or(`cnpj.eq.${cnpj},cnpj_cpf.eq.${cnpj}`)
      .limit(1)
      .maybeSingle();
    clienteId = data?.id ?? null;
    empresaId = (data as { empresa_id: string | null } | null)?.empresa_id ?? null;
  }

  const { data: criada, error: insertError } = await admin
    .from('contas_receber')
    .insert({
      descricao: descricaoDoTitulo(payload),
      valor,
      data_vencimento: vencimento,
      status: 'pendente',
      cliente_id: clienteId,
      empresa_id: empresaId,
      cliente_nome: payload.cliente?.nome ?? payload.empresa ?? payload.cliente_nome ?? null,
      numero_documento: numeroPedido,
      referencia_externa: referencia,
      origem: 'promo_champions',
      correlation_key,
      pedido_numero: numeroPedido,
      observacoes:
        payload.observacoes ?? `Pedido ${idPedido} gerado no Promo Champions (${correlation_key}).`,
    })
    .select('id')
    .single();

  if (insertError) {
    // Corrida de dois dispatchers: o índice único resolve; devolve replay.
    if (insertError.code === '23505') {
      const { data: concorrente } = await admin
        .from('contas_receber')
        .select('id')
        .eq('referencia_externa', referencia)
        .maybeSingle();
      return responder(
        req,
        200,
        {
          ok: true,
          status: 'idempotent_replay',
          conta_receber_id: concorrente?.id ?? null,
          correlation_key,
        },
        versao
      );
    }
    logger.error('insert_falhou', { error_message: insertError.message });
    await logger.flush();
    return responder(
      req,
      500,
      {
        ok: false,
        error: 'insert_failed',
        detail: insertError.message,
      },
      versao
    );
  }

  // Traço do recebimento (PR #770): qual pedido do Champions virou qual título.
  // Falha aqui não desfaz o título — fica no log.
  const { error: tracoErro } = await admin.from('vendas_recebidas').insert({
    correlation_key,
    pedido_id: idPedido,
    pedido_numero: numeroPedido,
    conta_receber_id: criada.id,
    payload: payload as unknown as Record<string, unknown>,
  });
  if (tracoErro && tracoErro.code !== '23505') {
    logger.warn('traco_falhou', { error_message: tracoErro.message });
  }

  logger.info('venda_aprovada_recebida', {
    status_code: 201,
    duration_ms: Date.now() - t0,
  });
  await logger.flush();

  return responder(
    req,
    201,
    {
      ok: true,
      status: 'created',
      conta_receber_id: criada.id,
      valor,
      data_vencimento: vencimento,
      cliente_vinculado: clienteId !== null,
      correlation_key,
    },
    versao
  );
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('receber-venda-aprovada', handler));
}
