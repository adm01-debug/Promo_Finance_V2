import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { handler, parseFormBitrix } from './index.ts';

const originalEnvGet = Deno.env.get;

function setupMockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    if (key === 'BITRIX24_WEBHOOK_SECRET') return 'bitrix-secret';
    return originalEnvGet(key);
  };
}

function restoreEnv() {
  Deno.env.get = originalEnvGet;
}

Deno.test({
  name: 'Bitrix24 Webhook: v2 inválido retorna 422 com header de versão',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify(null), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'bitrix-secret',
            'x-contract-version': 'v2',
          },
          body: JSON.stringify({
            event: 'ONCRMDEALADD',
            data: { FIELDS: { ID: '1' } },
          }),
        })
      );

      const body = await response.json();
      assertEquals(response.status, 422);
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(response.headers.get('x-contract-version'), 'v2');
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bitrix24 Webhook: JSON malformado autenticado retorna 422',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    try {
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'bitrix-secret',
          },
          body: '{',
        })
      );
      const body = await response.json();
      assertEquals(response.status, 422);
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(body.fields[0].code, 'invalid_json');
    } finally {
      restoreEnv();
    }
  },
});

Deno.test('Bitrix24: E-170 parseFormBitrix monta o objeto aninhado e ignora __proto__', () => {
  const obj = parseFormBitrix(
    'event=ONCRMDEALADD&data%5BFIELDS%5D%5BID%5D=42&auth%5Bapplication_token%5D=t&' +
      '__proto__%5Bpolluted%5D=1&ts=1764500000'
  );
  assertEquals(obj, {
    event: 'ONCRMDEALADD',
    data: { FIELDS: { ID: '42' } },
    auth: { application_token: 't' },
    ts: '1764500000',
  });
  assertEquals(({} as Record<string, unknown>).polluted, undefined);
});

function urlDe(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

Deno.test({
  name: 'Bitrix24: E-170 evento nativo form-urlencoded -> 200 e webhook_claim gravado',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    const claims: Record<string, unknown>[] = [];
    globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
      const url = urlDe(input);
      if (url.includes('/rpc/webhook_claim')) {
        claims.push(JSON.parse(String(init?.body ?? (input as Request).body)));
        return new Response(
          JSON.stringify([
            { id: 'c1', status: 'processing', attempts: 1, already_processed: false },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify(null), { status: 200 });
    };
    try {
      const form = new URLSearchParams({
        event: 'ONCRMDEALADD',
        event_handler_id: '7',
        'data[FIELDS][ID]': '42',
        ts: '1764500000',
        'auth[domain]': 'promo.bitrix24.com.br',
        'auth[application_token]': 'bitrix-secret',
      });
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        })
      );
      assertEquals(response.status, 200);
      const corpo = await response.json();
      // Aposentado: registra em webhooks_log, não processa e avisa o remetente.
      assertEquals(corpo.success, true);
      assertEquals(corpo.aposentado, true);
      assertEquals(corpo.duplicated, false);
      assertEquals(claims.length, 1);
      assertEquals(claims[0].p_source, 'bitrix24');
      assertEquals(claims[0].p_external_id, 'ONCRMDEALADD:1764500000');
      const payload = claims[0].p_payload as {
        data: { FIELDS: { ID: string } };
        auth: Record<string, string>;
      };
      assertEquals(payload.data.FIELDS.ID, '42');
      // O application_token nunca é persistido.
      assertEquals(payload.auth, { domain: 'promo.bitrix24.com.br' });
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bitrix24: E-170 form-urlencoded com application_token errado -> 401',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify(null), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'event=ONCRMDEALADD&data%5BFIELDS%5D%5BID%5D=1&auth%5Bapplication_token%5D=errado',
        })
      );
      assertEquals(response.status, 401);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bitrix24 Webhook: kill-switch corta o POST antes de qualquer escrita',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.get = (key: string) => {
      if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
      if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
      if (key === 'BITRIX24_WEBHOOK_SECRET') return 'bitrix-secret';
      if (key === 'INTEGRACOES_DESATIVADAS') return 'bling, bitrix24 ,asaas';
      return originalEnvGet(key);
    };
    const originalFetch = globalThis.fetch;
    let fetchChamado = false;
    globalThis.fetch = async () => {
      fetchChamado = true;
      return new Response(JSON.stringify(null), { status: 200 });
    };
    try {
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'bitrix-secret',
          },
          body: JSON.stringify({ event: 'ONCRMDEALADD', data: { FIELDS: { ID: '1' } } }),
        })
      );

      assertEquals(response.status, 503);
      const body = await response.json();
      assertEquals(body.error, 'integracao_desativada');
      assertEquals(fetchChamado, false);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bitrix24 Webhook: kill-switch nao afeta outros servicos desativados',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    Deno.env.get = (key: string) => {
      if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
      if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
      if (key === 'BITRIX24_WEBHOOK_SECRET') return 'bitrix-secret';
      if (key === 'INTEGRACOES_DESATIVADAS') return 'bling,asaas';
      return originalEnvGet(key);
    };
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify(null), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bitrix24-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'bitrix-secret' },
          body: JSON.stringify({ event: 'ONCRMDEALADD', data: { FIELDS: { ID: '1' } } }),
        })
      );

      // Nao e 503: o bitrix24 segue ativo, o fluxo normal prossegue.
      assertEquals(response.status !== 503, true);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});
