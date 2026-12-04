import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

Deno.env.set('DENO_TESTING', '1');

const { createHandler } = await import('./index.ts');
type Processamento = Awaited<ReturnType<Parameters<typeof createHandler>[0]['processar']>>;

type InsertCall = { table: string; row: Record<string, unknown> };

type AdminFake = {
  from: (t: string) => {
    insert: (r: Record<string, unknown>) => {
      select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> };
    };
  };
};

async function inserir(
  admin: AdminFake,
  tabela: string,
  row: Record<string, unknown>
): Promise<unknown> {
  const { data, error } = await admin.from(tabela).insert(row).select().single();
  if (error) throw new Error(error.message);
  return data;
}

async function executeAction(admin: AdminFake, body: CallbackBody): Promise<unknown> {
  const p = body.payload;
  const texto = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  if (body.action === 'create_task') {
    return await inserir(admin, 'bitrix24_activities', {
      activity_type: 'task',
      subject: texto(p.subject) ?? texto(p.title) ?? 'Task via n8n',
      order_id: texto(p.order_id),
      deal_id: typeof p.deal_id === 'number' ? p.deal_id : null,
    });
  }
  if (body.action === 'create_alert') {
    const severity = (texto(p.severity) ?? 'warning').toLowerCase();
    if (!new Set(['info', 'warning', 'critical', 'low', 'medium', 'high']).has(severity)) {
      throw new Error('severity invalida');
    }
    return await inserir(admin, 'alerts', {
      type: texto(p.type) ?? texto(p.alert_type) ?? 'n8n_generated',
      severity,
      title: texto(p.title) ?? 'Alerta via n8n',
      message: texto(p.message) ?? texto(p.description) ?? '',
      order_id: texto(p.order_id),
      driver_id: texto(p.driver_id),
      metadata: p,
    });
  }
  return await inserir(admin, 'audit_logs', {
    action: texto(p.action) ?? 'n8n_callback',
    table_name: texto(p.table_name) ?? 'n8n',
    record_id: texto(p.record_id),
    new_data: p,
  });
}

type ProcessarArgs = {
  source: string;
  externalId: string;
  eventType: string;
  payload: unknown;
};
type CallbackBody = { action: 'create_task' | 'create_alert' | 'log'; payload: Record<string, unknown> };

/**
 * Executa a mesma decisão de escrita do handler de produção (create_task →
 * bitrix24_activities, create_alert → alerts, log → audit_logs) contra o
 * `admin` fake, para o fake de idempotência gravar de verdade.
 */
function makeDeps(
  options: {
    secret?: string;
    bodyResult?: unknown;
    insertResult?: { data: unknown; error: { message: string } | null };
    rateLimited?: boolean;
    /** E-179: substitui o claim real (RPC webhook_claim) por um fake em memória. */
    processar?: (args: ProcessarArgs) => Promise<Processamento>;
  } = {}
) {
  const calls = {
    readBytes: 0,
    rateLimit: 0,
    inserts: [] as InsertCall[],
    processar: [] as Omit<ProcessarArgs, 'payload'>[],
  };
  // Idempotência em memória fiel ao contrato da RPC: mesmo (source, externalId)
  // devolve `alreadyProcessed` e não roda o efeito colateral de novo.
  const vistos = new Set<string>();

  const admin: AdminFake = {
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
      processar: async (args: ProcessarArgs): Promise<Processamento> => {
        calls.processar.push({
          source: args.source,
          externalId: args.externalId,
          eventType: args.eventType,
        });
        if (options.processar) return await options.processar(args);
        const chave = [args.source, args.externalId].join(':');
        const claim = { id: 'wh-1', status: 'success', attempts: 1, alreadyProcessed: false };
        if (vistos.has(chave)) return { claim: { ...claim, alreadyProcessed: true } };
        vistos.add(chave);
        const body = args.payload as unknown as CallbackBody;
        const result = await executeAction(admin, body);
        return { claim, result };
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

Deno.test('n8n-callback: E-179 mesma entrega duas vezes grava uma vez só', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: { action: 'create_alert', payload: { title: 'Estoque baixo' } },
  });
  const handler = createHandler(deps);
  const primeira = await handler(req());
  const segunda = await handler(req());
  assertEquals(primeira.status, 200);
  assertEquals(segunda.status, 200);
  // A segunda devolve 200 marcada como duplicada, sem repetir o INSERT.
  assertEquals(await segunda.json(), {
    ok: true,
    duplicated: true,
    action: 'create_alert',
  });
  assertEquals(calls.inserts.length, 1);
  assertEquals(calls.processar.length, 2);
  assertEquals(calls.processar[0].source, 'n8n');
  assertEquals(calls.processar[0].eventType, 'create_alert');
  // Sem event_id o externalId é o hash do corpo — igual nas duas entregas.
  assertEquals(calls.processar[0].externalId, calls.processar[1].externalId);
  assertEquals(/^[0-9a-f]{64}$/.test(calls.processar[0].externalId), true);
});

Deno.test('n8n-callback: E-179 event_id prevalece sobre o hash do corpo', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_task',
      payload: { subject: 'Tarefa' },
      event_id: 'n8n-exec-123',
    },
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 200);
  assertEquals(calls.processar[0].externalId, 'n8n-exec-123');
});

Deno.test('n8n-callback: E-179 corpos diferentes não são a mesma entrega', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: { action: 'create_task', payload: { subject: 'Tarefa A' } },
  });
  const { deps: outro, calls: callsB } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: { action: 'create_task', payload: { subject: 'Tarefa B' } },
  });
  await createHandler(deps)(req());
  await createHandler(outro)(req());
  assertEquals(calls.inserts.length, 1);
  assertEquals(callsB.inserts.length, 1);
  assertEquals(calls.processar[0].externalId === callsB.processar[0].externalId, false);
});

Deno.test('n8n-callback: E-179 evento_id inválido é 422 e não escreve', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: { action: 'create_task', payload: {}, event_id: '' },
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 422);
  assertEquals(calls.processar.length, 0);
  assertEquals(calls.inserts.length, 0);
});

Deno.test('n8n-callback: E-179 falha retryable responde 200 com will_retry', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    processar: () =>
      Promise.resolve<Processamento>({
        claim: { id: 'wh-1', status: 'pending', attempts: 1, alreadyProcessed: false },
        failure: { status: 'pending', willRetry: true, nextRetryAt: null, dlqId: null },
      }),
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: false, will_retry: true, status: 'pending' });
  // A falha é registrada pelo helper; o handler não pode responder 500 (o N8N
  // reentregaria e o DLQ nunca seria usado).
  assertEquals(calls.inserts.length, 0);
});
