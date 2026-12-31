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
          { id: 'w-9', source: 'source-desconhecido', event_type: 'x', payload: {} },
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
      p_error: 'sem handler de replay para source=source-desconhecido',
      p_retryable: true,
    });
    assertEquals(banco.de('webhook_mark_success').length, 0);
  })
);

/** Payload de um source com handler e o que o replay deve produzir. */
function cenarioSource(opts: {
  source: 'bling' | 'whatsapp';
  segredo?: string | null;
  status?: number;
}) {
  const banco = fakeSupabase({
    rpc: {
      webhook_dequeue_retries: () => [
        { id: 'w-1', source: opts.source, event_type: 'x', payload: { evento: 'teste' } },
      ],
      webhook_mark_success: () => null,
      webhook_mark_failure: () => [{ status: 'retrying', will_retry: true }],
    },
    tabelas: {
      integration_secrets:
        opts.segredo === null
          ? []
          : [
              {
                chave: `${opts.source}_webhook_secret`,
                valor: opts.segredo ?? 'segredo-do-provedor',
              },
            ],
    },
  });
  const chamadas: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv({ SUPABASE_URL: 'http://localhost:54321' }).get,
    exigirChamadaInterna,
    fetch: async (url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      chamadas.push({ url: String(url), headers, body: String(init?.body ?? '') });
      return new Response('{}', { status: opts.status ?? 200 });
    },
  });
  return { handler, banco, chamadas };
}

for (const source of ['bling', 'whatsapp'] as const) {
  Deno.test(
    `070: replay de ${source} chama o webhook de origem com x-webhook-token do provedor`,
    () =>
      comServiceKey(async () => {
        const { handler, banco, chamadas } = cenarioSource({ source });

        const r = await invoke(handler, { body: {}, headers: interno });

        assertEquals(r.status, 200);
        assertEquals(r.corpo, { picked: 1, ok: 1, failed: 0, semHandler: 0 });
        assertEquals(chamadas.length, 1);
        assertEquals(chamadas[0].url, `http://localhost:54321/functions/v1/${source}-webhook`);
        assertEquals(chamadas[0].headers['x-webhook-token'], 'segredo-do-provedor');
        assertEquals(chamadas[0].headers['x-replay'], '1');
        assertEquals(chamadas[0].headers['asaas-access-token'], undefined);
        assertEquals(JSON.parse(chamadas[0].body), { evento: 'teste' });
        assertEquals(banco.de('webhook_mark_success').length, 1);
      })
  );
}

Deno.test('070: source sem segredo configurado não chama o webhook e volta ao backoff', () =>
  comServiceKey(async () => {
    const { handler, banco, chamadas } = cenarioSource({ source: 'bling', segredo: null });

    const r = await invoke(handler, { body: {}, headers: interno });

    assertEquals(r.corpo, { picked: 1, ok: 0, failed: 1, semHandler: 0 });
    assertEquals(chamadas.length, 0);
    assertEquals(banco.de('webhook_mark_failure')[0].args, {
      p_id: 'w-1',
      p_error: 'segredo de webhook ausente para replay de bling',
      p_retryable: true,
    });
  })
);

Deno.test('070: evento do Bitrix24 aposentado é fechado sem chamar o webhook', () =>
  comServiceKey(async () => {
    const banco = fakeSupabase({
      rpc: {
        webhook_dequeue_retries: () => [
          { id: 'w-b24', source: 'bitrix24', event_type: 'ONCRMDEALADD', payload: {} },
        ],
        webhook_mark_success: () => null,
        webhook_mark_failure: () => [{ status: 'retrying', will_retry: true }],
      },
    });
    const chamadas: string[] = [];
    const handler = createHandler({
      supabase: () => banco.client,
      env: fakeEnv({ SUPABASE_URL: 'http://localhost:54321' }).get,
      exigirChamadaInterna,
      fetch: async (url) => {
        chamadas.push(String(url));
        return new Response('{}', { status: 200 });
      },
    });

    const r = await invoke(handler, { body: {}, headers: interno });

    // Reenviar ao endpoint aposentado queimaria tentativas sem efeito.
    assertEquals(r.corpo, { picked: 1, ok: 1, failed: 0, semHandler: 0 });
    assertEquals(chamadas.length, 0);
    assertEquals(banco.de('webhook_mark_success').length, 1);
    assertEquals(banco.de('webhook_mark_failure').length, 0);
  })
);

Deno.test('070: replay com HTTP de erro marca falha retentável em vez de sucesso', () =>
  comServiceKey(async () => {
    const { handler, banco } = cenarioSource({ source: 'bling', status: 500 });

    const r = await invoke(handler, { body: {}, headers: interno });

    assertEquals(r.corpo, { picked: 1, ok: 0, failed: 1, semHandler: 0 });
    assertEquals(banco.de('webhook_mark_success').length, 0);
    const falha = banco.de('webhook_mark_failure')[0].args as {
      p_id: string;
      p_error: string;
      p_retryable: boolean;
    };
    assertEquals(falha.p_id, 'w-1');
    assertEquals(falha.p_retryable, true);
    assertEquals(falha.p_error.startsWith('bling replay HTTP 500'), true);
  })
);
