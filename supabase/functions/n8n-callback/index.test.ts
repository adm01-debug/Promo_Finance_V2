import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

Deno.env.set('DENO_TESTING', '1');

const { createHandler } = await import('./index.ts');

type InsertCall = { table: string; row: Record<string, unknown> };

function makeDeps(
  options: {
    secret?: string;
    bodyResult?: unknown;
    insertResult?: { data: unknown; error: { message: string } | null };
    rateLimited?: boolean;
  } = {}
) {
  const calls = {
    readBytes: 0,
    rateLimit: 0,
    inserts: [] as InsertCall[],
  };

  const admin = {
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => ({
        select: () => ({
          single: () => {
            calls.inserts.push({ table, row });
            return Promise.resolve(options.insertResult ?? { data: { id: 'ok' }, error: null });
          },
        }),
      }),
    }),
  };

  const defaultBody = options.bodyResult ?? {
    action: 'create_task',
    payload: { subject: 'Follow-up' },
  };

  return {
    calls,
    deps: {
      getEnv: (name: string) => (name === 'N8N_CALLBACK_SECRET' ? options.secret : undefined),
      readBytes: (_req: Request) => {
        calls.readBytes++;
        return Promise.resolve(new TextEncoder().encode(JSON.stringify(defaultBody)));
      },
      rateLimit: (_req: Request, _cors: Record<string, string>) => {
        calls.rateLimit++;
        return Promise.resolve(options.rateLimited ? new Response(null, { status: 429 }) : null);
      },
      admin,
    },
  };
}

function req(headers: Record<string, string> = {}) {
  return new Request('http://localhost/n8n-callback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-n8n-secret': 'segredo-correto',
      ...headers,
    },
    body: '{}',
  });
}

Deno.test('n8n-callback: OPTIONS responde 200 sem tocar body ou DB', async () => {
  const { deps, calls } = makeDeps();
  const res = await createHandler(deps)(new Request('http://localhost/x', { method: 'OPTIONS' }));
  assertEquals(res.status, 200);
  assertEquals(calls.readBytes, 0);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: 405 para método inválido', async () => {
  const { deps, calls } = makeDeps();
  const res = await createHandler(deps)(new Request('http://localhost/x', { method: 'GET' }));
  assertEquals(res.status, 405);
  assertEquals(calls.readBytes, 0);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: 503 quando o segredo não está configurado', async () => {
  const { deps, calls } = makeDeps({ secret: undefined });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 503);
  assertEquals(await res.json(), { error: 'secret_not_configured' });
  // readBytes é chamado antes da verificação do segredo
  assertEquals(calls.readBytes, 1);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: 401 com segredo incorreto', async () => {
  const { deps, calls } = makeDeps({ secret: 'segredo-correto' });
  const res = await createHandler(deps)(req({ 'x-n8n-secret': 'segredo-errado' }));
  assertEquals(res.status, 401);
  assertEquals(await res.json(), { error: 'unauthorized' });
  // readBytes é chamado antes da verificação do segredo
  assertEquals(calls.readBytes, 1);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: E-168 x-n8n-secret recusado com o fallback desligado', async () => {
  const { deps, calls } = makeDeps({ secret: 'segredo-correto' });
  const getEnv = (name: string) =>
    name === 'N8N_CALLBACK_SEGREDO_ESTATICO' ? 'off' : deps.getEnv(name);
  const res = await createHandler({ ...deps, getEnv })(req());
  assertEquals(res.status, 401);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: E-171 rate limit depois da auth e antes de gravar', async () => {
  const negado = makeDeps({ secret: 'segredo-correto' });
  const r401 = await createHandler(negado.deps)(req({ 'x-n8n-secret': 'segredo-errado' }));
  assertEquals(r401.status, 401);
  assertEquals(negado.calls.rateLimit, 0);

  const { deps, calls } = makeDeps({ secret: 'segredo-correto', rateLimited: true });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 429);
  assertEquals(calls.rateLimit, 1);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: create_task insere em bitrix24_activities', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_task',
      payload: { subject: 'Task via fluxo' },
    },
    insertResult: { data: { id: 'task-1' }, error: null },
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    ok: true,
    action: 'create_task',
    result: { id: 'task-1' },
  });
  assertEquals(calls.readBytes, 1);
  assertEquals(calls.inserts.length, 1);
  assertEquals(calls.inserts[0], {
    table: 'bitrix24_activities',
    row: {
      activity_type: 'task',
      subject: 'Task via fluxo',
      order_id: null,
      deal_id: null,
    },
  });
});
