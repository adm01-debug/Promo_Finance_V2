import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

Deno.env.set('DENO_TESTING', '1');

const { createHandler } = await import('./index.ts');
import { montarTaskRow } from './create-task.ts';
type Processamento = Awaited<ReturnType<Parameters<typeof createHandler>[0]['processar']>>;

type InsertCall = { table: string; row: Record<string, unknown> };

type AdminFake = {
  from: (t: string) => {
    insert: (r: Record<string, unknown>) => {
      select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> };
    };
    select: (columns: string) => {
      eq: (
        column: string,
        value: string | null
      ) => {
        maybeSingle: () => Promise<{
          data: { id: string } | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
};

/** Espelho de `exigirContrato` de index.ts: falha não retentável → 422 no handler. */
class ErroContratoFake extends Error {
  naoRetentavel = true;
}

async function inserir(
  admin: AdminFake,
  tabela: string,
  row: Record<string, unknown>
): Promise<unknown> {
  const { data, error } = await admin.from(tabela).insert(row).select().single();
  if (error) throw new Error(error.message);
  return data;
}

async function executeAction(
  admin: AdminFake,
  body: CallbackBody,
  externalId: string
): Promise<unknown> {
  const p = body.payload;
  const texto = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  if (body.action === 'create_task') {
    // Bitrix24 fora do caminho: a tarefa nasce em `tarefas` (modulo nativo).
    return await inserir(admin, 'tarefas', montarTaskRow(p, externalId));
  }
  if (body.action === 'create_alert') {
    const severity = (texto(p.severity) ?? 'warning').toLowerCase();
    if (!new Set(['info', 'warning', 'critical', 'low', 'medium', 'high']).has(severity)) {
      throw new Error('severity invalida');
    }
    // Etapa 211: sem empresa_id válida o handler responde 422 antes de chegar aqui.
    const empresaId = texto(p.empresa_id);
    const { data: empresa } = await admin
      .from('empresas')
      .select('id')
      .eq('id', empresaId)
      .maybeSingle();
    if (!empresa) throw new ErroContratoFake('empresa_id inexistente');
    return await inserir(admin, 'alerts', {
      empresa_id: empresaId,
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
type CallbackBody = {
  action: 'create_task' | 'create_alert' | 'log';
  payload: Record<string, unknown>;
};

/**
 * Executa a mesma decisão de escrita do handler de produção (create_task →
 * tarefas, create_alert → alerts, log → audit_logs) contra o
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
    /** Etapa 211: ids que o fake de `empresas` reconhece como existentes. */
    empresasExistentes?: string[];
  } = {}
) {
  const calls = {
    readBytes: 0,
    rateLimit: 0,
    inserts: [] as InsertCall[],
    processar: [] as Omit<ProcessarArgs, 'payload'>[],
    consultas: [] as { table: string; column: string; value: string | null }[],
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
      // Etapa 211: o fake responde como a tabela `empresas` real — só as
      // empresas listadas em `empresasExistentes` são encontradas.
      select: (_columns: string) => ({
        eq: (column: string, value: string | null) => ({
          maybeSingle: () => {
            calls.consultas.push({ table, column, value });
            const existe = value !== null && (options.empresasExistentes ?? []).includes(value);
            return Promise.resolve({ data: existe ? { id: value } : null, error: null });
          },
        }),
      }),
    }),
  };

  const defaultBody = options.bodyResult ?? {
    action: 'create_task',
    payload: { subject: 'Follow-up', deal_id: 1234 },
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
        const result = await executeAction(admin, body, args.externalId);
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

Deno.test('n8n-callback: create_task insere em tarefas (modulo nativo)', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_task',
      payload: { subject: 'Task via fluxo', deal_id: 4321 },
      event_id: 'n8n-exec-1',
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
    table: 'tarefas',
    row: {
      sistema: 'finance',
      tipo: 'n8n_task',
      titulo: 'Task via fluxo',
      descricao: 'Negocio Bitrix (deal_id): 4321',
      time_id: 'finance',
      status: 'todo',
      prioridade: 'medium',
      etiquetas: ['n8n'],
      origem_evento: 'n8n.callback',
      conclusao: 'manual',
      chave_idempotencia: 'n8n-callback:n8n-exec-1',
    },
  });
});

Deno.test('n8n-callback: E-179 mesma entrega duas vezes grava uma vez só', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_alert',
      payload: { title: 'Estoque baixo', empresa_id: '11111111-1111-4111-8111-111111111111' },
    },
    empresasExistentes: ['11111111-1111-4111-8111-111111111111'],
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
      payload: { subject: 'Tarefa', activity_id: 10, deal_id: 1 },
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
    bodyResult: {
      action: 'create_task',
      payload: { subject: 'Tarefa A', activity_id: 10, deal_id: 1 },
    },
  });
  const { deps: outro, calls: callsB } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_task',
      payload: { subject: 'Tarefa B', activity_id: 11, deal_id: 2 },
    },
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

Deno.test(
  'n8n-callback: create_task sem deal_id abre tarefa nativa (sem vinculo Bitrix)',
  async () => {
    const { deps, calls } = makeDeps({
      secret: 'segredo-correto',
      bodyResult: {
        action: 'create_task',
        payload: { subject: 'Sem vinculo' },
        event_id: 'sem-deal',
      },
    });
    const res = await createHandler(deps)(req());
    assertEquals(res.status, 200);
    assertEquals(calls.inserts.length, 1);
    assertEquals(calls.inserts[0].table, 'tarefas');
    assertEquals(calls.inserts[0].row.titulo, 'Sem vinculo');
    assertEquals(calls.inserts[0].row.descricao, null);
  }
);

Deno.test(
  'n8n-callback: create_task com deal_id nao numerico ignora o vinculo legado',
  async () => {
    const { deps, calls } = makeDeps({
      secret: 'segredo-correto',
      bodyResult: {
        action: 'create_task',
        payload: { subject: 'x', deal_id: 'abc' },
        event_id: 'deal-invalido',
      },
    });
    const res = await createHandler(deps)(req());
    assertEquals(res.status, 200);
    assertEquals(calls.inserts.length, 1);
    assertEquals(calls.inserts[0].table, 'tarefas');
    assertEquals(calls.inserts[0].row.descricao, null);
  }
);

Deno.test('n8n-callback: E-211 create_alert grava na empresa informada', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_alert',
      payload: { title: 'Estoque baixo', empresa_id: '11111111-1111-4111-8111-111111111111' },
    },
    empresasExistentes: ['11111111-1111-4111-8111-111111111111'],
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 200);
  assertEquals(calls.inserts.length, 1);
  assertEquals(calls.inserts[0].table, 'alerts');
  assertEquals(calls.inserts[0].row.empresa_id, '11111111-1111-4111-8111-111111111111');
  // O tenant vem do payload validado, não do trigger.
  assertEquals(calls.consultas, [
    { table: 'empresas', column: 'id', value: '11111111-1111-4111-8111-111111111111' },
  ]);
});

Deno.test('n8n-callback: E-211 create_alert sem empresa_id é 422', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: { action: 'create_alert', payload: { title: 'Sem tenant' } },
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 422);
  assertEquals(calls.inserts.length, 0);
  const corpo = await res.json();
  assertEquals(corpo.fields[0].path, 'payload.empresa_id');
});

Deno.test('n8n-callback: E-211 empresa inexistente é 422 e não grava alerta', async () => {
  const { deps, calls } = makeDeps({
    secret: 'segredo-correto',
    bodyResult: {
      action: 'create_alert',
      payload: { title: 'Fantasma', empresa_id: '11111111-1111-4111-8111-111111111111' },
    },
    // O fake só conhece esta empresa; o uuid acima não existe na tabela.
    empresasExistentes: ['22222222-2222-4222-8222-222222222222'],
  });
  const res = await createHandler(deps)(req());
  assertEquals(res.status, 422);
  assertEquals(calls.inserts.length, 0);
});
