// Edge Function: receber-venda
// Recebe do Promo Champions o pedido que virou venda (evento `venda.aprovada`)
// e abre o titulo em `contas_receber`. Antes disso o Finance so recebia venda
// pelo bitrix24-sync ou por lancamento manual: o caminho "venda aprovada ->
// titulo a receber" nao existia.
//
// Envelope (igual ao credito-solicitacao / supply-dispatch do Champions):
//   headers: x-webhook-signature: sha256=<hex HMAC do corpo cru>
//   body:    { event, correlation_key, payload: { pedido_id, pedido_numero,
//              valor_total, vencimento?, cliente: { nome, cnpj, email } } }
//   secret:  CHAMPIONS_VENDA_WEBHOOK_SECRET
//
// Idempotencia: `origem` + `numero_documento` unicos por pedido. Reenvio do
// mesmo pedido atualiza o titulo pendente, nunca duplica.

import { createLogger } from '../_shared/observability.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { clientDeServico, segredosIguais } from '../_shared/auth-guard.ts';
import { validatePayload } from '../_shared/validation.ts';
import { VendaAprovadaSchema } from '../_shared/venda/schemas.ts';
import { normalizarCnpj } from '../_shared/credito/regras.ts';

const MAX_BODY_BYTES = 64 * 1024;
const ORIGEM = 'promo_champions';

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

function responder(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
  });
}

/** Vencimento padrao: 30 dias. Regra de negocio ainda nao parametrizada. */
function vencimentoPadrao(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
}

export const handler = withEdgeObservability('receber-venda', async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeadersPara(req) });
    }
    if (req.method !== 'POST') {
      return responder(req, 405, { ok: false, error: 'method_not_allowed' });
    }

    const logger = createLogger('receber-venda', getRequestId(req));

    const secret = Deno.env.get('CHAMPIONS_VENDA_WEBHOOK_SECRET');
    if (!secret) {
      logger.error('secret_missing', {
        error_message: 'CHAMPIONS_VENDA_WEBHOOK_SECRET ausente',
      });
      await logger.flush();
      return responder(req, 503, { ok: false, error: 'secret_not_configured' });
    }

    const rawBody = await req.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return responder(req, 413, { ok: false, error: 'payload_too_large' });
    }

    const header = req.headers.get('x-webhook-signature') ?? '';
    if (!header) return responder(req, 401, { ok: false, error: 'hmac_missing' });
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
      return responder(req, 400, { ok: false, error: 'invalid_json' });
    }

    const validation = validatePayload(VendaAprovadaSchema, parsed, 'receber-venda');
    if (!validation.success) {
      return responder(req, 422, {
        ok: false,
        error: 'invalid_payload',
        details: validation.details,
      });
    }
    const { correlation_key, payload } = validation.data;
    const admin = clientDeServico();

    const valor = typeof payload.valor_total === 'string'
      ? Number(payload.valor_total)
      : payload.valor_total;

    // Vincula ao cadastro quando o CNPJ ja existe no Finance.
    let clienteId: string | null = null;
    let empresaId: string | null = null;
    const cnpj = normalizarCnpj(payload.cliente?.cnpj ?? null);
    if (cnpj) {
      const { data } = await admin
        .from('clientes')
        .select('id, empresa_id')
        .eq('cnpj', cnpj)
        .limit(1)
        .maybeSingle();
      clienteId = data?.id ?? null;
      empresaId = (data as { empresa_id: string | null } | null)?.empresa_id ?? null;
    }

    const numeroDocumento = payload.pedido_numero || payload.pedido_id;
    const titulo = {
      descricao: `Venda ${numeroDocumento} — ${payload.cliente?.nome ?? 'Cliente'}`,
      valor,
      data_vencimento: payload.vencimento || vencimentoPadrao(),
      status: 'pendente',
      origem: ORIGEM,
      numero_documento: numeroDocumento,
      cliente_nome: payload.cliente?.nome ?? null,
      cliente_id: clienteId,
      empresa_id: empresaId,
      observacoes: `Pedido ${payload.pedido_id} gerado no Promo Champions (${correlation_key}).`,
    };

    const { data: existente } = await admin
      .from('contas_receber')
      .select('id, status')
      .eq('origem', ORIGEM)
      .eq('numero_documento', numeroDocumento)
      .maybeSingle();

    if (existente?.id) {
      // Nao sobrescreve titulo ja recebido: o Finance e' a verdade depois disso.
      if (existente.status === 'pendente') {
        const { error } = await admin
          .from('contas_receber')
          .update({ valor, data_vencimento: titulo.data_vencimento, updated_at: new Date().toISOString() })
          .eq('id', existente.id);
        if (error) {
          logger.error('update_failed', { error_message: error.message });
          await logger.flush();
          return responder(req, 500, { ok: false, error: 'update_failed' });
        }
      }
      await logger.flush();
      return responder(req, 200, {
        ok: true,
        status: 'duplicate_ignored',
        conta_id: existente.id,
        correlation_key,
      });
    }

    const { data: criado, error } = await admin
      .from('contas_receber')
      .insert(titulo)
      .select('id')
      .single();

    if (error) {
      logger.error('insert_failed', { error_message: error.message });
      await logger.flush();
      return responder(req, 500, { ok: false, error: 'insert_failed' });
    }

    // Traco do recebimento: qual pedido do Champions virou qual titulo.
    // Falha aqui nao desfaz o titulo (ja esta criado) — fica no log.
    const { error: tracoErr } = await admin
      .from('vendas_recebidas')
      .insert({
        correlation_key,
        pedido_id: payload.pedido_id,
        pedido_numero: payload.pedido_numero ?? null,
        conta_receber_id: criado?.id ?? null,
        payload: payload as unknown as Record<string, unknown>,
      });
    if (tracoErr && tracoErr.code !== '23505') {
      logger.warn('traco_falhou', { error_message: tracoErr.message });
    }

    logger.info('venda_recebida', { context: { conta_id: criado?.id, pedido_id: payload.pedido_id } });
    await logger.flush();
    return responder(req, 201, {
      ok: true,
      status: 'created',
      conta_id: criado?.id,
      correlation_key,
    });
  });

Deno.serve(handler);
