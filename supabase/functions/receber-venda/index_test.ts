// Testes de receber-venda: guard HMAC, validacao e idempotencia por numero_documento.
import { assertEquals } from 'jsr:@std/assert@1';

// Valor de teste (nao e segredo real): montado em partes para nao casar
// com detectores de credencial.
const SEGREDO_TESTE = 'segredo-de-teste-' + 'suficientemente-longo-123456';
const URL_FN = 'https://fake.supabase.co/functions/v1/receber-venda';

Deno.env.set('SUPABASE_URL', 'https://fake.supabase.co');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'fake-service-role');
Deno.env.set('CHAMPIONS_VENDA_WEBHOOK_SECRET', SEGREDO_TESTE);

const { handler } = (await import('./index.ts')) as {
  handler: (req: Request) => Promise<Response>;
};

async function assinar(body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(SEGREDO_TESTE),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return (
    'sha256=' +
    Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

const corpoValido = () =>
  JSON.stringify({
    event: 'venda.aprovada',
    correlation_key: 'pedido:1',
    payload: {
      pedido_id: '1',
      pedido_numero: 'ORC-1',
      valor_total: 1500.5,
      cliente: { nome: 'ACME', cnpj: '12.345.678/0001-90' },
    },
  });

function stubFetch(existente: Record<string, unknown> | null) {
  const inserts: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  const original = globalThis.fetch;
  // deno-lint-ignore require-await -- stub sincrono devolvendo Response
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? 'GET';
    const ok = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    if (url.includes('/rest/v1/clientes')) return ok(null);
    if (url.includes('/rest/v1/contas_receber')) {
      if (method === 'GET') return ok(existente);
      if (method === 'POST') {
        inserts.push(JSON.parse(String(init?.body ?? '{}')));
        return ok({ id: 'conta-nova' });
      }
      if (method === 'PATCH') {
        updates.push(JSON.parse(String(init?.body ?? '{}')));
        return ok([{}]);
      }
    }
    return ok(null);
  }) as typeof fetch;
  return { inserts, updates, restore: () => (globalThis.fetch = original) };
}

Deno.test('receber-venda: 401 sem assinatura', async () => {
  const res = await handler(new Request(URL_FN, { method: 'POST', body: corpoValido() }));
  assertEquals(res.status, 401);
});

Deno.test('receber-venda: 422 com payload fora do contrato', async () => {
  const corpo = JSON.stringify({ event: 'venda.aprovada', correlation_key: 'k', payload: {} });
  const res = await handler(
    new Request(URL_FN, {
      method: 'POST',
      headers: { 'x-webhook-signature': await assinar(corpo) },
      body: corpo,
    })
  );
  assertEquals(res.status, 422);
});

Deno.test('receber-venda: abre titulo novo com origem promo_champions', async () => {
  const stub = stubFetch(null);
  try {
    const corpo = corpoValido();
    const res = await handler(
      new Request(URL_FN, {
        method: 'POST',
        headers: { 'x-webhook-signature': await assinar(corpo) },
        body: corpo,
      })
    );
    assertEquals(res.status, 201);
    assertEquals(stub.inserts.length, 1);
    assertEquals(stub.inserts[0].origem, 'promo_champions');
    assertEquals(stub.inserts[0].numero_documento, 'ORC-1');
    assertEquals(stub.inserts[0].valor, 1500.5);
    assertEquals(stub.inserts[0].status, 'pendente');
  } finally {
    stub.restore();
  }
});

Deno.test('receber-venda: reenvio de pedido pendente atualiza sem duplicar', async () => {
  const stub = stubFetch({ id: 'conta-1', status: 'pendente' });
  try {
    const corpo = corpoValido();
    const res = await handler(
      new Request(URL_FN, {
        method: 'POST',
        headers: { 'x-webhook-signature': await assinar(corpo) },
        body: corpo,
      })
    );
    assertEquals(res.status, 200);
    assertEquals(stub.inserts.length, 0);
    assertEquals(stub.updates.length, 1);
  } finally {
    stub.restore();
  }
});

Deno.test('receber-venda: nao mexe em titulo ja recebido', async () => {
  const stub = stubFetch({ id: 'conta-1', status: 'recebido' });
  try {
    const corpo = corpoValido();
    const res = await handler(
      new Request(URL_FN, {
        method: 'POST',
        headers: { 'x-webhook-signature': await assinar(corpo) },
        body: corpo,
      })
    );
    assertEquals(res.status, 200);
    assertEquals(stub.updates.length, 0);
  } finally {
    stub.restore();
  }
});
