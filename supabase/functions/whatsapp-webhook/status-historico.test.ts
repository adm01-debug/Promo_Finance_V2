import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { createHandler } from './index.ts';
import type { DepsServico } from '../_shared/handler-deps.ts';

const originalEnvGet = Deno.env.get;

function setupMockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    if (key === 'WHATSAPP_WEBHOOK_SECRET') return 'whatsapp-secret';
    return originalEnvGet(key);
  };
}

function restoreEnv() {
  Deno.env.get = originalEnvGet;
}

type Chamada = { tabela: string; metodo: string; args: unknown[] };

/**
 * Dublê mínimo do client Supabase: registra as escritas por tabela e responde
 * as RPCs de idempotência (webhook_claim / webhook_mark_*).
 */
function fakeSupabase(
  respostas: Record<string, { error?: { message: string } | null }>,
  linhasAfetadas = 1
): {
  supabase: unknown;
  chamadas: Chamada[];
} {
  const chamadas: Chamada[] = [];
  const builder = (tabela: string): Record<string, unknown> => {
    const chain: Record<string, unknown> = {};
    const registrar =
      (metodo: string) =>
      (...args: unknown[]) => {
        chamadas.push({ tabela, metodo, args });
        return chain;
      };
    chain.update = registrar('update');
    chain.insert = registrar('insert');
    chain.select = registrar('select');
    chain.eq = registrar('eq');
    chain.order = registrar('order');
    chain.limit = registrar('limit');
    chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
    chain.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve({
        data: Array.from({ length: linhasAfetadas }, (_, i) => ({ id: `${tabela}-${i}` })),
        error: respostas[`${tabela}.update`]?.error ?? null,
      }).then(resolve, reject);
    return chain;
  };
  const supabase = {
    from: (tabela: string) => {
      chamadas.push({ tabela, metodo: 'from', args: [] });
      return builder(tabela);
    },
    rpc: (nome: string, args: Record<string, unknown>) => {
      chamadas.push({ tabela: `rpc:${nome}`, metodo: 'rpc', args: [args] });
      if (nome === 'webhook_claim') {
        return Promise.resolve({
          data: [{ id: 'evt-1', status: 'processing', attempts: 1, already_processed: false }],
          error: null,
        });
      }
      if (nome === 'webhook_mark_failure') {
        return Promise.resolve({
          data: [{ status: 'retrying', will_retry: true, next_retry_at: null, dlq_id: null }],
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: null });
    },
  };
  return { supabase, chamadas };
}

const deps = (supabase: unknown): DepsServico => ({ supabase: () => supabase }) as DepsServico;

Deno.test({
  name: 'WhatsApp Webhook (E-102): status grava em historico_cobranca, nunca em execucoes_cobranca',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
    const { supabase, chamadas } = fakeSupabase({});
    try {
      const response = await createHandler(deps(supabase))(
        new Request('http://localhost/whatsapp-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'whatsapp-secret' },
          body: JSON.stringify({
            event: 'status',
            messageId: 'nao-existe-123',
            status: 'delivered',
            from: '5511999999999',
          }),
        })
      );
      const alvosDeUpdate = chamadas.filter((c) => c.metodo === 'update').map((c) => c.tabela);
      assertEquals(alvosDeUpdate, ['historico_cobranca']);
      assertEquals(
        chamadas.some((c) => c.tabela === 'execucoes_cobranca' && c.metodo === 'update'),
        false
      );
      const filtro = chamadas.find((c) => c.metodo === 'eq' && c.args[0] === 'provider_message_id');
      assertEquals(filtro?.args[1], 'nao-existe-123');
      // Zero linhas casadas é terminal: devolve sucesso ao provedor.
      if (!response.ok) throw new Error(`esperado 2xx, veio ${response.status}`);
      const body = await response.json();
      assertEquals(body.success, true);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'WhatsApp Webhook (E-102): messageId sem correspondência é terminal (sem retry)',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
    const { supabase, chamadas } = fakeSupabase({}, 0);
    try {
      const response = await createHandler(deps(supabase))(
        new Request('http://localhost/whatsapp-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'whatsapp-secret' },
          body: JSON.stringify({
            event: 'status',
            messageId: 'nao-existe-456',
            status: 'read',
            from: '5511999999999',
          }),
        })
      );
      const body = await response.json();
      assertEquals(response.status, 200);
      assertEquals(body.success, true);
      assertEquals(body.status, undefined);
      assertEquals(
        chamadas.some((c) => c.tabela === 'rpc:webhook_mark_failure'),
        false
      );
      assertEquals(
        chamadas.some((c) => c.tabela === 'rpc:webhook_mark_success'),
        true
      );
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'WhatsApp Webhook (E-102): erro real de banco continua retentável',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
    const { supabase, chamadas } = fakeSupabase({
      'historico_cobranca.update': { error: { message: 'connection reset' } },
    });
    try {
      const response = await createHandler(deps(supabase))(
        new Request('http://localhost/whatsapp-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'whatsapp-secret' },
          body: JSON.stringify({
            event: 'status',
            messageId: 'abc-123',
            status: 'read',
            from: '5511999999999',
          }),
        })
      );
      const body = await response.json();
      assertEquals(body.success, false);
      assertEquals(body.will_retry, true);
      const falha = chamadas.find((c) => c.tabela === 'rpc:webhook_mark_failure');
      assertEquals(falha?.args[0], {
        p_id: 'evt-1',
        p_error: 'update historico_cobranca: connection reset',
        p_retryable: true,
      });
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});
