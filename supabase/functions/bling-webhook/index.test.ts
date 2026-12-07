import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

const originalEnvGet = Deno.env.get;

function setupMockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    if (key === 'BLING_WEBHOOK_SECRET') return 'test-webhook-secret';
    return originalEnvGet(key);
  };
}

function restoreEnv() {
  Deno.env.get = originalEnvGet;
}

Deno.test({
  name: 'Bling Webhook: returns 405 for GET requests',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const response = await handler(
      new Request('http://localhost/bling-webhook', { method: 'GET' })
    );
    assertEquals(response.status, 405);
  },
});

Deno.test({
  name: 'Bling Webhook: returns 422 for invalid payload',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) =>
      String(url).includes('/rpc/rate_limit_check')
        ? new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 })
        : new Response(JSON.stringify([]), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'test-webhook-secret',
          },
          body: JSON.stringify({ invalid: 'payload' }),
        })
      );
      assertEquals(response.status, 422);
      const body = await response.json();
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(Array.isArray(body.fields), true);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: "Bling Webhook: successfully handles a valid 'pedido.criado' event",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('/rpc/rate_limit_check')) {
        return new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 });
      }
      if (String(url).includes('/rpc/webhook_claim')) {
        return new Response(
          JSON.stringify([
            {
              id: 'event-123',
              status: 'processing',
              attempts: 1,
              already_processed: false,
            },
          ]),
          { status: 200 }
        );
      }
      if (String(url).includes('/rpc/webhook_mark_success')) {
        return new Response(JSON.stringify(null), { status: 200 });
      }
      return new Response(JSON.stringify({ id: 'event-123', ok: true }), {
        status: 201,
      });
    };
    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'test-webhook-secret',
          },
          body: JSON.stringify({
            event: 'pedido.criado',
            module: 'Pedido de Venda',
            data: { id: 12345, situacao: { id: 6 } },
          }),
        })
      );
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.ok, true);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bling Webhook: rejeita requisição sem autenticação',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) =>
      String(url).includes('/rpc/rate_limit_check')
        ? new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 })
        : new Response(JSON.stringify([]), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'pedido.criado',
            module: 'Pedido de Venda',
            data: { id: 1 },
          }),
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
  name: 'Bling Webhook: JSON malformado autenticado retorna envelope 422',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) =>
      String(url).includes('/rpc/rate_limit_check')
        ? new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 })
        : new Response(JSON.stringify([]), { status: 200 });
    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'test-webhook-secret',
          },
          body: '{',
        })
      );
      const body = await response.json();
      assertEquals(response.status, 422);
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(body.fields[0].code, 'invalid_json');
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bling Webhook: falha fechada quando o rate limit está indisponível',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    // Rate limit indisponível: o próprio RPC falha (fetch lança), e o helper
    // em fail-closed tem de responder 503 com Retry-After.
    globalThis.fetch = async () => {
      throw new Error('indisponível');
    };
    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'test-webhook-secret',
          },
          body: JSON.stringify({
            event: 'pedido.criado',
            module: 'Pedido de Venda',
            data: { id: 1 },
          }),
        })
      );
      assertEquals(response.status, 503);
      assertEquals(response.headers.get('Retry-After'), '1');
      const body = await response.json();
      assertEquals(body.code, 'UPSTREAM_ERROR');
      assertEquals(body.message, 'rate_limit_indisponivel');
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Bling Webhook: contato não sincroniza clientes globalmente sem empresa_id',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    const urls: string[] = [];
    globalThis.fetch = async (input) => {
      if (String(input).includes('/rpc/rate_limit_check')) {
        return new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 });
      }
      const url = String(input);
      urls.push(url);

      if (url.includes('/rpc/webhook_claim')) {
        return new Response(
          JSON.stringify([
            {
              id: 'event-456',
              status: 'processing',
              attempts: 1,
              already_processed: false,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/rpc/webhook_mark_success')) {
        return new Response(JSON.stringify(null), { status: 200 });
      }
      // Destino do alerta: empresa conectada ao Bling e dono admin/financeiro.
      if (url.includes('/rest/v1/bling_tokens')) {
        return new Response(JSON.stringify([{ empresa_id: 'empresa-1' }]), { status: 200 });
      }
      if (url.includes('/rest/v1/profiles')) {
        return new Response(JSON.stringify({ id: 'financeiro-1' }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: 'ok' }), { status: 201 });
    };

    try {
      const response = await handler(
        new Request('http://localhost/bling-webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-token': 'test-webhook-secret',
          },
          body: JSON.stringify({
            event: 'alterar',
            module: 'Contatos',
            data: {
              id: 99,
              nome: 'Cliente sem tenant',
              numeroDocumento: '12345678000199',
              email: 'cliente@empresa.com',
              celular: '11999999999',
            },
          }),
        })
      );

      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.ok, true);
      assertEquals(
        urls.some((url) => /\/rest\/v1\/clientes(\?|$)/.test(url)),
        false
      );
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});
