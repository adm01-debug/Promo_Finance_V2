/**
 * Etapa 068: o alerta gerado por um evento do Bling chega com `user_id` e
 * `empresa_id` preenchidos (antes o INSERT violava 23502 e o evento era
 * marcado como sucesso e descartado).
 */
import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

const originalEnvGet = Deno.env.get;

function comEnv(fn: () => Promise<void>) {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    if (key === 'BLING_WEBHOOK_SECRET') return 'test-webhook-secret';
    return originalEnvGet(key);
  };
  return fn().finally(() => {
    Deno.env.get = originalEnvGet;
  });
}

function montarFetch(alertas: Record<string, unknown>[]) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/rpc/rate_limit_check')) {
      return new Response(JSON.stringify({ permitido: true, contagem: 1 }), { status: 200 });
    }
    if (url.includes('/rpc/webhook_claim')) {
      return new Response(
        JSON.stringify([
          { id: 'event-1', status: 'processing', attempts: 1, already_processed: false },
        ]),
        { status: 200 }
      );
    }
    if (url.includes('/rpc/webhook_mark_success') || url.includes('/rpc/webhook_mark_failure')) {
      return new Response(JSON.stringify(null), { status: 200 });
    }
    if (url.includes('/rest/v1/bling_tokens')) {
      return new Response(JSON.stringify([{ empresa_id: 'empresa-1' }]), { status: 200 });
    }
    if (url.includes('/rest/v1/profiles')) {
      return new Response(JSON.stringify({ id: 'financeiro-1' }), { status: 200 });
    }
    if (url.includes('/rest/v1/alertas') && init?.method === 'POST') {
      alertas.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ id: 'ok' }), { status: 201 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };
}

async function disparar(body: unknown) {
  return await handler(
    new Request('http://localhost/bling-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-token': 'test-webhook-secret',
      },
      body: JSON.stringify(body),
    })
  );
}

Deno.test({
  name: '068: pedido de venda cancelado gera alerta com user_id e empresa_id',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comEnv(async () => {
      const alertas: Record<string, unknown>[] = [];
      const originalFetch = globalThis.fetch;
      globalThis.fetch = montarFetch(alertas) as typeof fetch;
      try {
        const response = await disparar({
          event: 'situacao:alterada',
          module: 'Pedido de Venda',
          data: { id: 777, situacao: { id: 12 } },
        });
        assertEquals(response.status, 200);
        assertEquals(alertas.length, 1);
        assertEquals(alertas[0].tipo, 'bling_pedido');
        assertEquals(alertas[0].user_id, 'financeiro-1');
        assertEquals(alertas[0].empresa_id, 'empresa-1');
        assertEquals(alertas[0].lido, false);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  },
});

Deno.test({
  name: '068: NF-e cancelada gera alerta com user_id e empresa_id',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comEnv(async () => {
      const alertas: Record<string, unknown>[] = [];
      const originalFetch = globalThis.fetch;
      globalThis.fetch = montarFetch(alertas) as typeof fetch;
      try {
        const response = await disparar({
          event: 'cancelamento',
          module: 'Nota Fiscal',
          data: { id: 888 },
        });
        assertEquals(response.status, 200);
        assertEquals(alertas.length, 1);
        assertEquals(alertas[0].tipo, 'bling_nfe');
        assertEquals(alertas[0].prioridade, 'alta');
        assertEquals(alertas[0].user_id, 'financeiro-1');
        assertEquals(alertas[0].empresa_id, 'empresa-1');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  },
});
