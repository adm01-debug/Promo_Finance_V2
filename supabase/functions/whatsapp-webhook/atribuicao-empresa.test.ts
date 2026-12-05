// Etapa 202 (ACH-ITG-10): a resposta do cliente é atribuída pela empresa do
// envio (historico_cobranca.provider_message_id), nunca por telefone sozinho.
// Sem elo único, o evento é aceito e NADA é gravado na auditoria — perder uma
// linha é melhor que gravar a conversa de um tenant na trilha de outro.

import { assert, assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { createHandler } from './index.ts';

const originalEnvGet = Deno.env.get;
const EMPRESA_A = '11111111-1111-1111-1111-111111111111';
const EMPRESA_B = '22222222-2222-2222-2222-222222222222';
const TELEFONE = '5511999999999';

type Inserido = { tabela: string; valores: Record<string, unknown> };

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

function fakeClient(opcoes: {
  historico: Array<Record<string, unknown>>;
  execucoes?: Array<Record<string, unknown>>;
}) {
  const inserts: Inserido[] = [];
  const consultas: string[] = [];
  const client = {
    inserts,
    consultas,
    rpc: (nome: string) => {
      consultas.push(`rpc:${nome}`);
      const resultado = Promise.resolve({
        data: [{ id: 'claim-1', status: 'processing', attempts: 1, already_processed: false }],
        error: null,
      });
      // checkRateLimit faz .maybeSingle() e o claim faz await direto
      return Object.assign(resultado, { maybeSingle: () => resultado });
    },
    from: (tabela: string) => {
      const filtros: Array<[string, unknown]> = [];
      consultas.push(tabela);
      const builder = {
        update: () => builder,
        in: () => builder,
        eq(coluna: string, valor: unknown) {
          filtros.push([coluna, valor]);
          return builder;
        },
        select: () => builder,
        order: () => builder,
        limit: () => {
          const resultado = Promise.resolve({
            data:
              tabela === 'historico_cobranca'
                ? opcoes.historico
                : tabela === 'execucoes_cobranca'
                  ? (opcoes.execucoes ?? [])
                  : [],
            error: null,
          });
          return Object.assign(resultado, {
            maybeSingle: () =>
              Promise.resolve({ data: opcoes.historico[0] ?? null, error: null }),
          });
        },
        maybeSingle: () =>
          Promise.resolve({
            data: tabela === 'historico_cobranca' ? (opcoes.historico[0] ?? null) : null,
            error: null,
          }),
        insert: (valores: Record<string, unknown>) => {
          console.log('DBG-INSERT', tabela, JSON.stringify(valores));
          inserts.push({ tabela, valores });
          return Promise.resolve({ error: null });
        },
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: opcoes.execucoes ?? [], error: null }).then(resolve),
      };
      return builder;
    },
  };
  return client;
}

function respostaDoCliente(client: ReturnType<typeof fakeClient>) {
  const handler = createHandler({
    supabase: () => client as never,
    env: (nome: string) => Deno.env.get(nome),
  });
  return handler(
    new Request('http://localhost/whatsapp-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-webhook-token': 'whatsapp-secret' },
      body: JSON.stringify({
        event: 'message',
        messageId: 'wamid-abc',
        from: TELEFONE,
        text: 'Bom dia, já paguei a parcela',
      }),
    })
  );
}

Deno.test(
  'elo por provider_message_id define a empresa do insert',
  comEnv(async () => {
    const client = fakeClient({
      historico: [{ empresa_id: EMPRESA_A, conta_receber_id: 'cr-1' }],
      // telefone tambem aparece em B: o elo real manda
      execucoes: [{ empresa_id: EMPRESA_B, destinatario: TELEFONE }],
    });
    const response = await respostaDoCliente(client);
    assertEquals(response.status, 200);

    const auditoria = client.inserts.find((i) => i.tabela === 'asaas_audit_trail');
    assert(auditoria, 'deveria gravar auditoria');
    const details = auditoria!.valores.details as Record<string, unknown>;
    assertEquals(details.empresa_id, EMPRESA_A);
    assertEquals(details.conta_receber_id, 'cr-1');
    assertEquals(auditoria!.valores.action, 'WHATSAPP_REPLY');
  })
);

Deno.test(
  'sem elo e com duas empresas no telefone: aceita o evento e nao grava auditoria',
  comEnv(async () => {
    const client = fakeClient({
      historico: [],
      execucoes: [
        { empresa_id: EMPRESA_A, destinatario: TELEFONE },
        { empresa_id: EMPRESA_B, destinatario: TELEFONE },
      ],
    });
    const response = await respostaDoCliente(client);
    assertEquals(response.status, 200);
    assertEquals(
      client.inserts.filter((i) => i.tabela === 'asaas_audit_trail').length,
      0
    );
  })
);

Deno.test(
  'sem elo e com uma unica empresa no telefone: usa essa empresa',
  comEnv(async () => {
    const client = fakeClient({
      historico: [],
      execucoes: [{ empresa_id: EMPRESA_A, conta_receber_id: 'cr-9', destinatario: TELEFONE }],
    });
    const response = await respostaDoCliente(client);
    assertEquals(response.status, 200);
    const auditoria = client.inserts.find((i) => i.tabela === 'asaas_audit_trail');
    assert(auditoria, 'deveria gravar auditoria com uma unica empresa');
    assertEquals((auditoria!.valores.details as Record<string, unknown>).empresa_id, EMPRESA_A);
  })
);
