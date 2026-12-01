import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  expectProblem,
  fakeEnv,
  fakeSupabase,
  invoke,
  rpcsWebhook,
  type OpcoesFakeSupabase,
} from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const TOKEN = 'test-asaas-token';

function cenarioAsaas(
  opts: {
    token?: string | undefined;
    banco?: OpcoesFakeSupabase;
    rateLimitPermitido?: boolean;
  } = {}
) {
  const banco = fakeSupabase({
    tabelas: {
      asaas_payments: [
        {
          id: 'local-1',
          asaas_id: 'pay_123',
          status: 'PENDING',
          conta_receber_id: 'cr-1',
          valor: 150,
        },
      ],
      asaas_transfers: [{ id: 'local-t1', asaas_id: 'tra_1', status: 'PENDING' }],
      contas_receber: [{ id: 'cr-1', status: 'pendente' }],
    },
    rpc: rpcsWebhook({ rateLimitPermitido: opts.rateLimitPermitido }),
    ...opts.banco,
  });
  const env = fakeEnv({ ASAAS_WEBHOOK_TOKEN: 'token' in opts ? opts.token : TOKEN });
  const handler = createHandler({ supabase: () => banco.client, env: env.get });
  return { handler, banco };
}

const headersAsaas = (extra: Record<string, string> = {}) => ({
  'asaas-access-token': TOKEN,
  ...extra,
});

Deno.test('Asaas Webhook: v1 inválido retorna 422 com header de versão', async () => {
  const { handler } = cenarioAsaas();
  const r = await invoke(handler, {
    body: { payment: { id: 'pay_123' } },
    headers: headersAsaas(),
  });
  expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['event'] });
  assertEquals(r.headers.get('x-contract-version'), 'v1');
  assertEquals(r.headers.get('deprecation'), '@1795564800');
});

Deno.test('Asaas Webhook: v2 JSON malformado retorna 422', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, {
    rawBody: '{',
    headers: headersAsaas({ 'content-type': 'application/json', 'x-contract-version': 'v2' }),
  });
  const corpo = expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['$'] });
  assertEquals((corpo.fields as Array<{ code: string }>)[0].code, 'invalid_json');
  // E-171: rate limit roda antes do parse; nada além dele toca o banco.
  assertEquals(
    banco.chamadas.map((c) => c.alvo),
    ['rate_limit_check']
  );
});

Deno.test(
  'Asaas Webhook: PAYMENT_RECEIVED atualiza a cobrança e baixa a conta a receber',
  async () => {
    const { handler, banco } = cenarioAsaas();
    const r = await invoke(handler, {
      body: {
        id: 'evt_1',
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_123', status: 'RECEIVED' },
      },
      headers: headersAsaas(),
    });
    assertEquals(r.status, 200);
    assertEquals(r.corpo, { success: true });
    assertEquals(banco.tabelas.asaas_payments[0].status, 'RECEIVED');
    assertEquals(banco.tabelas.contas_receber[0].status, 'pago');
    assertEquals(banco.de('asaas_audit_trail', 'insert').length, 1);
  }
);

Deno.test('Asaas Webhook: E-169 chave extra do payload real não vira 422', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, {
    body: {
      event: 'PAYMENT_RECEIVED',
      dateCreated: '2026-11-30 10:00:00',
      account: { id: 'acc_1' },
      payment: { id: 'pay_123', status: 'RECEIVED' },
    },
    headers: headersAsaas(),
  });
  assertEquals(r.status, 200, r.texto);
  assertEquals(r.corpo, { success: true });
  assertEquals(banco.tabelas.asaas_payments[0].status, 'RECEIVED');
});
