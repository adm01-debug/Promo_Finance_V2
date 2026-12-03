import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { exigirChamadaInterna } from '../_shared/auth-guard.ts';
import {
  expectProblem,
  fakeEnv,
  fakeSupabase,
  invoke,
} from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const SERVICE_KEY = 'service-role-de-teste';

function cenario(opts: { token?: string; respostaReplay?: number } = {}) {
  const banco = fakeSupabase({
    rpc: {
      webhook_dequeue_retries: () => [
        { id: 'w-1', source: 'asaas', event_type: 'PAYMENT_RECEIVED', payload: { event: 'x' } },
        { id: 'w-2', source: 'desconhecido', event_type: 'x', payload: {} },
      ],
      webhook_mark_success: () => null,
      webhook_mark_failure: () => [{ status: 'retrying', will_retry: true }],
    },
  });
  const chamadas: Array<{ url: string; headers: HeadersInit | undefined }> = [];
  const env = fakeEnv({
    SUPABASE_URL: 'http://localhost:54321',
    ASAAS_WEBHOOK_TOKEN: 'token' in opts ? opts.token : 'token-asaas',
  });
  const handler = createHandler({
    supabase: () => banco.client,
    env: env.get,
    exigirChamadaInterna,
    fetch: async (url, init) => {
      chamadas.push({ url: String(url), headers: init?.headers });
      return new Response('{}', { status: opts.respostaReplay ?? 200 });
    },
  });
  return { handler, banco, chamadas };
}

/** `exigirChamadaInterna` lê a service role do ambiente. */
function comServiceKey<T>(fn: () => Promise<T>): Promise<T> {
  const restaurar = fakeEnv({ SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY }).instalar();
  return fn().finally(restaurar);
}

const interno = { Authorization: `Bearer ${SERVICE_KEY}` };

Deno.test('webhook-retry-worker: 405 fora de POST (E-166)', async () => {
  const { handler, banco } = cenario();
  assertEquals((await invoke(handler, { method: 'GET' })).status, 405);
  assertEquals(banco.chamadas, []);
});

Deno.test('webhook-retry-worker: sem credencial interna é 401 e não desenfileira', () =>
  comServiceKey(async () => {
    const { handler, banco } = cenario();
    const r = await invoke(handler, { body: {}, headers: { Authorization: 'Bearer anon' } });
    assertEquals(r.status, 401);
    assertEquals(banco.chamadas, []);
  })
);

Deno.test('webhook-retry-worker: limit fora do contrato é 422', () =>
  comServiceKey(async () => {
    const { handler } = cenario();
    expectProblem(await invoke(handler, { body: { limit: 0 }, headers: interno }), {
      status: 422,
      code: 'VALIDATION_ERROR',
      fieldPaths: ['limit'],
    });
  })
);

Deno.test('webhook-retry-worker: reenvia o Asaas com o token e marca sucesso', () =>
  comServiceKey(async () => {
    const { handler, banco, chamadas } = cenario();
    const r = await invoke(handler, { body: { limit: 10 }, headers: interno });
    assertEquals(r.status, 200);
    assertEquals(r.corpo, { picked: 2, ok: 1, failed: 0, semHandler: 1 });
    assertEquals(chamadas.length, 1);
    assertEquals(chamadas[0].url, 'http://localhost:54321/functions/v1/asaas-webhook');
    assertEquals(
      (chamadas[0].headers as Record<string, string>)['asaas-access-token'],
      'token-asaas'
    );
    assertEquals(banco.de('webhook_mark_success').length, 1);
    // source sem handler é lacuna do worker: volta ao backoff em vez de morrer no DLQ.
    assertEquals(banco.de('webhook_mark_failure')[0].args, {
      p_id: 'w-2',
      p_error: 'sem handler de replay para source=desconhecido',
      p_retryable: true,
    });
  })
);

Deno.test('webhook-retry-worker: sem ASAAS_WEBHOOK_TOKEN não reenvia (fail-closed)', () =>
  comServiceKey(async () => {
    const { handler, banco, chamadas } = cenario({ token: undefined });
    const r = await invoke(handler, { body: {}, headers: interno });
    assertEquals(r.corpo, { picked: 2, ok: 0, failed: 1, semHandler: 1 });
    assertEquals(chamadas.length, 0);
    assertEquals(banco.de('webhook_mark_success').length, 0);
  })
);

Deno.test('webhook-retry-worker: replay com erro HTTP volta para retry', () =>
  comServiceKey(async () => {
    const { handler, banco } = cenario({ respostaReplay: 500 });
    const r = await invoke(handler, { body: {}, headers: interno });
    assertEquals(r.corpo, { picked: 2, ok: 0, failed: 1, semHandler: 1 });
    assertEquals(
      banco.de('webhook_mark_failure').map((c) => (c.args as { p_retryable: boolean }).p_retryable),
      [true, true]
    );
  })
);

Deno.test('webhook-retry-worker: source sem handler não vai ao DLQ e é contado à parte', () =>
  comServiceKey(async () => {
    const banco = fakeSupabase({
      rpc: {
        webhook_dequeue_retries: () => [
          { id: 'w-9', source: 'bling', event_type: 'x', payload: {} },
        ],
        webhook_mark_success: () => null,
        webhook_mark_failure: () => [{ status: 'retrying', will_retry: true }],
      },
    });
    const handler = createHandler({
      supabase: () => banco.client,
      env: fakeEnv({ SUPABASE_URL: 'http://localhost:54321', ASAAS_WEBHOOK_TOKEN: 'token' }).get,
      exigirChamadaInterna,
      fetch: async () => new Response('{}', { status: 200 }),
    });

    const r = await invoke(handler, { body: {}, headers: interno });

    assertEquals(r.status, 200);
    assertEquals(r.corpo, { picked: 1, ok: 0, failed: 0, semHandler: 1 });
    assertEquals(banco.de('webhook_mark_failure').length, 1);
    assertEquals(banco.de('webhook_mark_failure')[0].args, {
      p_id: 'w-9',
      p_error: 'sem handler de replay para source=bling',
      p_retryable: true,
    });
    assertEquals(banco.de('webhook_mark_success').length, 0);
  })
);
