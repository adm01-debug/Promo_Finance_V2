// Etapa 104b: um evento de status fora de ordem não pode rebaixar o estado.
// Bug original: `status === 'read' ? 'lido' : ... ? 'entregue' : 'enviado'`
// gravava 'enviado' para QUALQUER outro status.

import { assert, assertEquals, assertFalse } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { createHandler, estadosAnteriores, estadoPorEvento } from './index.ts';

const originalEnvGet = Deno.env.get;

function comEnv(fn: () => Promise<void>) {
  return async () => {
    Deno.env.get = (key: string) => {
      if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
      if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
      if (key === 'WHATSAPP_WEBHOOK_SECRET') return 'whatsapp-secret';
      return originalEnvGet(key);
    };
    try {
      await fn();
    } finally {
      Deno.env.get = originalEnvGet;
    }
  };
}

type Update = {
  tabela: string;
  valores: Record<string, unknown>;
  filtros: Array<[string, unknown]>;
};

/** Linhas existentes por tabela: o handler procura o messageId nas duas. */
function fakeClient(
  existentes: Partial<Record<string, unknown[]>> = { historico_cobranca: [{ id: 'h1' }] }
) {
  const updates: Update[] = [];
  const linhas = (tabela: string) => existentes[tabela] ?? [];
  const client = {
    updates,
    existentes,
    rpc: (nome: string) => {
      if (nome === 'webhook_claim') {
        return Promise.resolve({
          data: [{ id: 'claim-1', status: 'processing', attempts: 1, already_processed: false }],
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: null });
    },
    from: (tabela: string) => {
      const update: Update = { tabela, valores: {}, filtros: [] };
      const builder = {
        update(valores: Record<string, unknown>) {
          update.valores = valores;
          updates.push(update);
          return builder;
        },
        insert: () => Promise.resolve({ error: null }),
        in(coluna: string, valores: unknown) {
          update.filtros.push([`in:${coluna}`, valores]);
          return builder;
        },
        eq(coluna: string, valor: unknown) {
          update.filtros.push([coluna, valor]);
          return builder;
        },
        select: () => builder,
        order: () => builder,
        limit: () => Promise.resolve({ data: linhas(tabela), error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: linhas(tabela), error: null }).then(resolve),
      };
      return builder;
    },
  };
  return client;
}

async function enviar(client: ReturnType<typeof fakeClient>, status: string) {
  const handler = createHandler({
    supabase: () => client as never,
    env: (nome: string) => Deno.env.get(nome),
  });
  const response = await handler(
    new Request('http://localhost/whatsapp-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'whatsapp-secret' },
      body: JSON.stringify({
        event: 'message-status',
        messageId: 'teste-ord',
        status,
        from: '5511999999999',
      }),
    })
  );
  return response;
}

Deno.test('mapa de progresso: read→lido, delivered→entregue, qualquer outro→enviado', () => {
  assertEquals(estadoPorEvento('read'), 'lido');
  assertEquals(estadoPorEvento('delivered'), 'entregue');
  assertEquals(estadoPorEvento('sent'), 'enviado');
  assertEquals(estadoPorEvento(undefined), null);
  assertEquals(estadosAnteriores('entregue'), ['enviado']);
  assertEquals(estadosAnteriores('enviado'), []);
  assertEquals(estadosAnteriores('lido'), ['enviado', 'entregue']);
});

Deno.test(
  'delivered atrasado não rebaixa lido: filtro só aceita estados anteriores',
  comEnv(async () => {
    const client = fakeClient();
    const response = await enviar(client, 'delivered');
    assertEquals(response.status, 200);
    const update = client.updates[0];
    assertEquals(update.tabela, 'historico_cobranca');
    assertEquals(update.valores.status, 'entregue');
    const filtroStatus = update.filtros.find(([campo]) => campo === 'in:status');
    assert(filtroStatus, 'o UPDATE precisa filtrar o status atual');
    assertEquals(filtroStatus![1], ['enviado']);
    assertFalse(
      (filtroStatus![1] as string[]).includes('lido'),
      'UPDATE filtrando por lido rebaixaria a linha'
    );
    assertEquals(
      update.filtros.find(([campo]) => campo === 'provider_message_id')?.[1],
      'teste-ord'
    );
  })
);

Deno.test(
  'mensagem que não está em nenhuma tabela não gera UPDATE',
  comEnv(async () => {
    const client = fakeClient({});
    const response = await enviar(client, 'delivered');
    assertEquals(response.status, 200);
    assertEquals(client.updates.length, 0);
  })
);

Deno.test(
  'etapa 202: execucoes_cobranca nao e mais consultada por provider_message_id',
  comEnv(async () => {
    // A coluna nao existe nessa tabela: o select antigo errava sempre e
    // derrubava o evento em RetryableError antes de chegar na atribuicao.
    const client = fakeClient({ execucoes_cobranca: [{ id: 'e1' }] });
    const response = await enviar(client, 'delivered');
    assertEquals(response.status, 200);
    assertEquals(client.updates.length, 0);
  })
);

Deno.test(
  'read avança para lido a partir de enviado ou entregue',
  comEnv(async () => {
    const client = fakeClient();
    const response = await enviar(client, 'read');
    assertEquals(response.status, 200);
    const update = client.updates[0];
    assertEquals(update.valores.status, 'lido');
    assertEquals(update.filtros.find(([campo]) => campo === 'in:status')?.[1], [
      'enviado',
      'entregue',
    ]);
  })
);
