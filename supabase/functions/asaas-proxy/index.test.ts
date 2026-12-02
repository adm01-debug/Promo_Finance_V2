import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

/**
 * Unit Tests for Asaas Proxy
 * Testing authorization and basic validation logic
 */

const originalEnvGet = Deno.env.get;

function setupMockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'ASAAS_API_KEY') return 'test-key';
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_ANON_KEY') return 'test-anon-key';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    return originalEnvGet(key);
  };
}

function restoreEnv() {
  Deno.env.get = originalEnvGet;
}

Deno.test({
  name: 'Asaas Proxy: returns 401 if Authorization header is missing',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'listar_clientes', data: {} }),
      });

      const response = await handler(req);
      assertEquals(response.status, 401);
      const body = await response.json();
      assertEquals(body.code, 'UNAUTHORIZED');
      assertEquals(body.message, 'Não autorizado');
    } finally {
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: returns 422 for invalid action (Ação desconhecida)',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const urlStr = url.toString();
      if (urlStr.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/user_roles')) {
        return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    };

    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer some-token',
        },
        body: JSON.stringify({ action: 'unknown_action_test', data: {} }),
      });

      const response = await handler(req);
      const body = await response.json();
      assertEquals(response.status, 422);
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(body.message, 'Ação desconhecida: unknown_action_test');
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: successfully calls consultar_saldo',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const urlStr = url.toString();
      if (urlStr.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/user_roles')) {
        return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
      }
      if (urlStr.includes('/finance/balance')) {
        return new Response(JSON.stringify({ balance: 1500.5 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    };

    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer some-token',
        },
        body: JSON.stringify({ action: 'consultar_saldo', data: {} }),
      });

      const response = await handler(req);
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.balance, 1500.5);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

/**
 * PIX: a chave de idempotência é reservada no banco ANTES da chamada ao Asaas.
 * O índice único (empresa_id, idempotency_key) é o árbitro da concorrência —
 * ver migration 20261201131000 e a etapa 079 de docs/qa/04-PLANO.md.
 */
type RespostaMock = { status: number; body: unknown };

function montarFetchPix(opcoes: {
  reservaVencida: boolean;
  respostaAsaas?: RespostaMock;
  linhaExistente?: Record<string, unknown> | null;
}) {
  const chamadas = { asaasTransfers: 0, upsert: 0, patch: 0, select: 0 };

  const fetchMock = async (url: string | URL | Request, init?: RequestInit) => {
    const urlStr = url.toString();
    const metodo = (init?.method || 'GET').toUpperCase();

    if (urlStr.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/user_empresas')) {
      return new Response(JSON.stringify([{ empresa_id: 'emp-1' }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/user_roles')) {
      return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/asaas_transfers')) {
      if (metodo === 'POST') {
        chamadas.upsert++;
        // Reserva perdida: ON CONFLICT DO NOTHING devolve zero linhas.
        const corpo = opcoes.reservaVencida
          ? [{ id: 'linha-nova', metadata: {}, status: 'PENDING' }]
          : [];
        return new Response(JSON.stringify(corpo), { status: 201 });
      }
      if (metodo === 'PATCH') {
        chamadas.patch++;
        return new Response(JSON.stringify([{ id: 'linha-nova' }]), { status: 200 });
      }
      chamadas.select++;
      const existente = opcoes.linhaExistente === undefined ? null : opcoes.linhaExistente;
      return new Response(JSON.stringify(existente ? [existente] : []), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/asaas_audit_trail')) {
      return new Response(JSON.stringify([]), { status: 201 });
    }
    // Prefixo completo, não substring: CodeQL (incomplete URL substring
    // sanitization) reprova `includes('api.asaas.com')`, porque um host
    // arbitrário pode vir antes ou depois dele.
    if (urlStr.startsWith('https://api.asaas.com/') && urlStr.includes('/transfers')) {
      chamadas.asaasTransfers++;
      const resp = opcoes.respostaAsaas ?? {
        status: 200,
        body: { id: 'tra_novo', status: 'PENDING' },
      };
      return new Response(JSON.stringify(resp.body), {
        status: resp.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  };

  return { fetchMock, chamadas };
}

function requisicaoPix(idempotencyKey = 'chave-1') {
  return new Request('http://localhost/asaas-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer some-token' },
    body: JSON.stringify({
      action: 'transferir_pix',
      data: {
        empresa_id: 'emp-1',
        valor: 10,
        chave_pix: 'chave@exemplo.com',
        tipo_chave: 'EMAIL',
        idempotency_key: idempotencyKey,
      },
    }),
  });
}

Deno.test({
  name: 'Asaas Proxy: PIX reserva a chave antes de chamar o Asaas e transfere uma única vez',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    const { fetchMock, chamadas } = montarFetchPix({ reservaVencida: true });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;
    try {
      const response = await handler(requisicaoPix());
      assertEquals(response.status, 200);
      await response.json();
      // reserva gravada antes do provedor, provedor chamado UMA vez,
      // e a mesma linha atualizada com o asaas_id (PATCH, não um 2º INSERT)
      assertEquals(chamadas.upsert, 1);
      assertEquals(chamadas.asaasTransfers, 1);
      assertEquals(chamadas.patch, 1);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: PIX com reserva perdida devolve a linha existente e NÃO chama o Asaas',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    const { fetchMock, chamadas } = montarFetchPix({
      reservaVencida: false,
      linhaExistente: { id: 'linha-antiga', asaas_id: 'tra_antigo', status: 'PENDING' },
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;
    try {
      const response = await handler(requisicaoPix('chave-repetida'));
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.id, 'linha-antiga');
      assertEquals(body.asaas_id, 'tra_antigo');
      assertEquals(chamadas.asaasTransfers, 0);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: PIX recusado pelo Asaas mantém a reserva marcada como falha',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    const originalFetch = globalThis.fetch;
    const { fetchMock, chamadas } = montarFetchPix({
      reservaVencida: true,
      respostaAsaas: {
        status: 400,
        body: { errors: [{ code: 'invalid_value', description: 'Saldo insuficiente' }] },
      },
    });
    globalThis.fetch = fetchMock as typeof globalThis.fetch;
    try {
      const response = await handler(requisicaoPix('chave-recusada'));
      assertEquals(response.status, 422);
      await response.json();
      assertEquals(chamadas.upsert, 1);
      // a reserva é marcada como falha (PATCH), nunca apagada
      assertEquals(chamadas.patch, 1);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});
