import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import {
  AsaasWebhookSchema,
  AsaasWebhookV2Schema,
  Bitrix24WebhookSchema,
  CnpjaLookupSchema,
  Bitrix24WebhookV2Schema,
  createErrorResponse,
  parseJsonBody,
  validatePayload,
  WhatsappWebhookSchema,
  WhatsappWebhookV2Schema,
} from './validation.ts';
import { z } from './zod.ts';

/**
 * ExecuÃ§Ã£o real do helper (nÃ£o sÃ³ a detecÃ§Ã£o textual do gate zod-coverage):
 * corpo malformado tem de virar 422 com `invalid_json` e CORS, e corpo vÃ¡lido
 * tem de passar intacto. Antes do helper, o `req.json()` nu estourava e o
 * catch do handler respondia 500 â€” que `withEdgeObservability` conta como erro
 * e leva para o SLO, o health score e os alertas de p95.
 */

function req(corpo: string | null): Request {
  return new Request('https://exemplo.test/fn', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://exemplo.test' },
    body: corpo,
  });
}

Deno.test('corpo JSON vÃ¡lido passa intacto', async () => {
  const r = await parseJsonBody(req('{"a":1,"b":"x"}'), 'teste');
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data, { a: 1, b: 'x' });
});

Deno.test('JSON truncado devolve 422 com invalid_json', async () => {
  const r = await parseJsonBody(req('{"a":1,'), 'teste');
  assertEquals(r.success, false);
  if (r.success) return;
  assertEquals(r.response.status, 422);
  const body = await r.response.json();
  assertEquals(body.fields[0].code, 'invalid_json');
  assertEquals(body.fields[0].path, '$');
  assertEquals(typeof r.response.headers.get('access-control-allow-origin'), 'string');
  assertEquals(r.response.headers.get('content-type'), 'application/json');
});

Deno.test('corpo vazio devolve 422, nÃ£o 500', async () => {
  const r = await parseJsonBody(req(''), 'teste');
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.response.status, 422);
});

Deno.test('headers explÃ­citos tÃªm precedÃªncia sobre o CORS calculado', async () => {
  // Access-Control-Allow-Origin EM CONFLITO com o que corsHeadersPara(req)
  // devolveria: um header sÃ³-meu (x-marcador) nÃ£o provaria precedÃªncia, porque
  // uma implementaÃ§Ã£o que sobrescrevesse os explÃ­citos com o CORS calculado
  // continuaria passando â€” o header nÃ£o colide com nada.
  const semExplicito = await parseJsonBody(req('nao-e-json'), 'teste');
  assertEquals(semExplicito.success, false);
  if (semExplicito.success) return;
  const origemCalculada = semExplicito.response.headers.get('access-control-allow-origin');

  const explicito = 'https://precedencia.invalido';
  assertEquals(origemCalculada === explicito, false);

  const r = await parseJsonBody(req('nao-e-json'), 'teste', {
    'Access-Control-Allow-Origin': explicito,
    'x-marcador': 'sim',
  });
  assertEquals(r.success, false);
  if (r.success) return;
  assertEquals(r.response.headers.get('access-control-allow-origin'), explicito);
  assertEquals(r.response.headers.get('x-marcador'), 'sim');
});

// E-155: o validador devolve a Response pronta; ninguÃ©m mais remonta o 422 a
// partir de uma string mÃ¡gica, e `createErrorResponse` respeita o status pedido.
Deno.test('validatePayload devolve 422 pronto, sem campo `error`', async () => {
  const r = validatePayload(
    z.object({ empresa_id: z.string().uuid() }),
    { empresa_id: 'x' },
    'teste',
    req('{}')
  );
  assertEquals(r.success, false);
  if (r.success) return;
  assertEquals('error' in r, false);
  assertEquals(r.response.status, 422);
  const body = await r.response.json();
  assertEquals(body.code, 'VALIDATION_ERROR');
  assertEquals(body.fields[0].path, 'empresa_id');
  assertEquals(typeof r.response.headers.get('access-control-allow-origin'), 'string');
});

Deno.test('createErrorResponse nÃ£o converte mais "Contract Violation" em 422', async () => {
  const res = createErrorResponse('Invalid payload schema (Contract Violation)', 400);
  assertEquals(res.status, 400);
  assertEquals((await res.json()).code, 'INTERNAL');
});

// E-169: payloads reais trazem chaves que o schema nÃ£o declara. A raiz tolera
// (.strip()) em vez de devolver 422 a um evento legÃ­timo; os obrigatÃ³rios
// continuam obrigatÃ³rios.
Deno.test('E-169: webhooks aceitam chaves extras na raiz e descartam', () => {
  const asaas = {
    event: 'PAYMENT_RECEIVED',
    id: 'evt_1',
    dateCreated: '2026-11-30 10:00:00',
    account: { id: 'acc_1' },
    payment: { id: 'pay_1', status: 'RECEIVED', value: 10 },
  };
  for (const schema of [AsaasWebhookSchema, AsaasWebhookV2Schema]) {
    const r = schema.safeParse(asaas);
    assertEquals(r.success, true);
    if (r.success) assertEquals('dateCreated' in r.data, false);
  }

  const bitrix = {
    event: 'ONCRMDEALADD',
    event_id: 'e1',
    event_handler_id: '7',
    data: { FIELDS: { ID: '1' } },
    ts: '1764500000',
  };
  for (const schema of [Bitrix24WebhookSchema, Bitrix24WebhookV2Schema]) {
    assertEquals(schema.safeParse(bitrix).success, true);
  }

  const whatsapp = { event: 'message', messageId: 'm1', from: '5511', session: 'promo' };
  for (const schema of [WhatsappWebhookSchema, WhatsappWebhookV2Schema]) {
    assertEquals(schema.safeParse(whatsapp).success, true);
  }
});

Deno.test('E-169: obrigatÃ³rios seguem obrigatÃ³rios mesmo com .strip()', () => {
  assertEquals(AsaasWebhookSchema.safeParse({ extra: 1 }).success, false);
  assertEquals(AsaasWebhookV2Schema.safeParse({ event: 'X' }).success, false);
  assertEquals(Bitrix24WebhookSchema.safeParse({ event: 'X', extra: 1 }).success, false);
  assertEquals(WhatsappWebhookSchema.safeParse({ event: 'message' }).success, false);
});

/**
 * O front (useSituacaoCadastral/useCnpjaLookup) manda `somenteCache: true` e o
 * handler cnpja-lookup le `validation.data.somenteCache`. O schema terminava em
 * `.strict()`, entao o campo era rejeitado como desconhecido e a situacao
 * cadastral nunca carregava. Este teste trava o contrato: os tres campos que o
 * handler consome precisam passar.
 */
Deno.test('CnpjaLookupSchema: aceita somenteCache junto de cnpj e force', () => {
  const soCache = CnpjaLookupSchema.safeParse({ cnpj: '12345678000199', somenteCache: true });
  assertEquals(soCache.success, true);
  assertEquals(soCache.success && soCache.data.somenteCache, true);

  assertEquals(CnpjaLookupSchema.safeParse({ cnpj: '12345678000199', force: true }).success, true);
  assertEquals(CnpjaLookupSchema.safeParse({ cnpj: '12345678000199' }).success, true);
});

Deno.test('CnpjaLookupSchema: continua estrito para campos desconhecidos', () => {
  assertEquals(CnpjaLookupSchema.safeParse({ cnpj: '12345678000199', extra: 1 }).success, false);
  assertEquals(
    CnpjaLookupSchema.safeParse({ cnpj: '12345678000199', somenteCache: 'true' }).success,
    false
  );
});
