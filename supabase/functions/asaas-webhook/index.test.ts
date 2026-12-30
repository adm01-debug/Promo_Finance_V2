import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  expectProblem,
  fakeEnv,
  fakeSupabase,
  invoke,
  rpcsWebhook,
  type OpcoesFakeSupabase,
} from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const TOKEN = 'test-asaas-token';

function cenarioAsaas(
  opts: {
    token?: string | undefined;
    banco?: OpcoesFakeSupabase;
    rateLimitPermitido?: boolean;
    donaDaChave?: string;
  } = {}
) {
  const banco = fakeSupabase({
    tabelas: {
      asaas_payments: [
        {
          id: 'local-1',
          asaas_id: 'pay_123',
          status: 'PENDING',
          conta_receber_id: 'cr-1',
          valor: 150,
        },
      ],
      asaas_transfers: [{ id: 'local-t1', asaas_id: 'tra_1', status: 'PENDING' }],
      contas_receber: [{ id: 'cr-1', status: 'pendente' }],
      asaas_customers: [{ id: 'cli-9', asaas_id: 'cus_9', empresa_id: 'emp-2' }],
      empresas: [
        { id: 'emp-1', ativo: true },
        { id: 'emp-2', ativo: true },
      ],
    },
    rpc: rpcsWebhook({ rateLimitPermitido: opts.rateLimitPermitido }),
    ...opts.banco,
  });
  const env = fakeEnv({
    ASAAS_WEBHOOK_TOKEN: 'token' in opts ? opts.token : TOKEN,
    ASAAS_API_KEY: 'chave-de-teste',
    ASAAS_EMPRESA_ID: opts.donaDaChave,
  });
  const handler = createHandler({ supabase: () => banco.client, env: env.get });
  return { handler, banco };
}

const headersAsaas = (extra: Record<string, string> = {}) => ({
  'asaas-access-token': TOKEN,
  ...extra,
});

Deno.test('Asaas Webhook: v1 inválido retorna 422 com header de versão', async () => {
  const { handler } = cenarioAsaas();
  const r = await invoke(handler, {
    body: { payment: { id: 'pay_123' } },
    headers: headersAsaas(),
  });
  expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['event'] });
  assertEquals(r.headers.get('x-contract-version'), 'v1');
  assertEquals(r.headers.get('deprecation'), '@1795564800');
});

Deno.test('Asaas Webhook: v2 JSON malformado retorna 422', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, {
    rawBody: '{',
    headers: headersAsaas({ 'content-type': 'application/json', 'x-contract-version': 'v2' }),
  });
  const corpo = expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['$'] });
  assertEquals((corpo.fields as Array<{ code: string }>)[0].code, 'invalid_json');
  // E-171: rate limit roda antes do parse; nada além dele toca o banco.
  assertEquals(
    banco.chamadas.map((c) => c.alvo),
    ['rate_limit_check']
  );
});

Deno.test(
  'Asaas Webhook: PAYMENT_RECEIVED atualiza a cobrança e baixa a conta a receber',
  async () => {
    const { handler, banco } = cenarioAsaas();
    const r = await invoke(handler, {
      body: {
        id: 'evt_1',
        event: 'PAYMENT_RECEIVED',
        payment: {
          id: 'pay_123',
          status: 'RECEIVED',
          netValue: 98.01,
          paymentDate: '2026-12-09',
          creditDate: '2026-12-10',
        },
      },
      headers: headersAsaas(),
    });
    assertEquals(r.status, 200);
    assertEquals(r.corpo, { success: true });
    assertEquals(banco.tabelas.asaas_payments[0].status, 'RECEIVED');
    assertEquals(banco.tabelas.asaas_payments[0].valor_liquido, 98.01);
    assertEquals(banco.tabelas.asaas_payments[0].data_pagamento, '2026-12-10');
    assertEquals(banco.tabelas.contas_receber[0].status, 'pago');
    assertEquals(banco.de('asaas_audit_trail', 'insert').length, 1);
  }
);

Deno.test('Asaas Webhook: E-169 chave extra do payload real não vira 422', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, {
    body: {
      event: 'PAYMENT_RECEIVED',
      dateCreated: '2026-11-30 10:00:00',
      account: { id: 'acc_1' },
      payment: { id: 'pay_123', status: 'RECEIVED' },
    },
    headers: headersAsaas(),
  });
  assertEquals(r.status, 200, r.texto);
  assertEquals(r.corpo, { success: true });
  assertEquals(banco.tabelas.asaas_payments[0].status, 'RECEIVED');
});

// RB-012: TRANSFER_DONE → comprovante oficial + `pagamento.efetuado` (via RPC).
const PDF_TESTE = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);

function cenarioTransferencia(donaDaChave = 'emp1') {
  return cenarioAsaas({
    donaDaChave,
    banco: {
      tabelas: {
        asaas_transfers: [
          {
            id: 'local-t1',
            asaas_id: 'tra_1',
            status: 'PENDING',
            empresa_id: 'emp1',
            conta_pagar_id: 'cp1',
            comprovante_storage_path: null,
            pagamento_efetuado_evento_id: null,
          },
        ],
        pagamento_solicitado_parcelas: [{ id: 'p1', conta_pagar_id: 'cp1' }],
      },
      rpc: {
        ...rpcsWebhook(),
        registrar_comprovante_pagamento_pix: () => ({ emitido: true, evento_id: 'ev1' }),
      },
    },
  });
}

const eventoDone = {
  id: 'evt_t1',
  event: 'TRANSFER_DONE',
  transfer: {
    id: 'tra_1',
    status: 'DONE',
    transactionReceiptUrl: 'https://www.asaas.com/comprovantes/abc',
  },
};

/** O Asaas confirma a transferência; o resto é o arquivo do comprovante. */
const asaasConfirma = (arquivo: () => Response) =>
  ((entrada: string | URL | Request) =>
    Promise.resolve(
      String(entrada).startsWith('https://api.asaas.com/')
        ? Response.json(eventoDone.transfer)
        : arquivo()
    )) as typeof fetch;

async function comFetch(fn: typeof fetch, corpo: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = fn;
  try {
    await corpo();
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test(
  'Asaas Webhook: TRANSFER_DONE baixa o comprovante e publica pagamento.efetuado',
  async () => {
    const { handler, banco } = cenarioTransferencia();
    await comFetch(
      asaasConfirma(() => new Response(PDF_TESTE)),
      async () => {
        const r = await invoke(handler, { body: eventoDone, headers: headersAsaas() });
        assertEquals(r.status, 200);
        assertEquals(r.corpo, { success: true });
      }
    );
    assertEquals(banco.tabelas.asaas_transfers[0].status, 'DONE');
    assertEquals(banco.de('comprovantes-financeiro', 'upload').length, 1);
    assertEquals(banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 1);
  }
);

Deno.test(
  'Asaas Webhook: comprovante indisponível reagenda o webhook e o reenvio conclui',
  async () => {
    const { handler, banco } = cenarioTransferencia();
    await comFetch(
      asaasConfirma(() => new Response('x', { status: 503 })),
      async () => {
        const r = await invoke(handler, { body: eventoDone, headers: headersAsaas() });
        assertEquals(r.status, 200);
        assertEquals((r.corpo as { success: boolean; will_retry: boolean }).success, false);
        assertEquals((r.corpo as { will_retry: boolean }).will_retry, true);
      }
    );
    // O status já era DONE: o reenvio ainda tem de concluir o comprovante.
    assertEquals(banco.tabelas.asaas_transfers[0].status, 'DONE');
    assertEquals(banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 0);
    await comFetch(
      asaasConfirma(() => new Response(PDF_TESTE)),
      async () => {
        const r = await invoke(handler, { body: eventoDone, headers: headersAsaas() });
        assertEquals(r.corpo, { success: true });
      }
    );
    assertEquals(banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 1);
  }
);

Deno.test(
  'Asaas Webhook: empresa sem conta Asaas volta à fila em vez de anunciar sem confirmar',
  async () => {
    const { handler, banco } = cenarioTransferencia('outra-empresa');
    await comFetch(
      asaasConfirma(() => new Response(PDF_TESTE)),
      async () => {
        const r = await invoke(handler, { body: eventoDone, headers: headersAsaas() });
        assertEquals((r.corpo as { will_retry: boolean }).will_retry, true);
      }
    );
    assertEquals(banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 0);
  }
);

Deno.test('Asaas Webhook: TRANSFER_FAILED não baixa comprovante nem publica evento', async () => {
  const { handler, banco } = cenarioTransferencia();
  const r = await invoke(handler, {
    body: { id: 'evt_t2', event: 'TRANSFER_FAILED', transfer: { id: 'tra_1', status: 'FAILED' } },
    headers: headersAsaas(),
  });
  assertEquals(r.corpo, { success: true });
  assertEquals(banco.tabelas.asaas_transfers[0].status, 'FAILED');
  assertEquals(banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 0);
});

Deno.test(
  'Asaas Webhook: COB-06 pagamento sem título local é registrado como órfão, não descartado',
  async () => {
    const { handler, banco } = cenarioAsaas();
    const r = await invoke(handler, {
      body: {
        id: 'evt_orfao',
        event: 'PAYMENT_RECEIVED',
        payment: {
          id: 'pay_sem_titulo',
          status: 'RECEIVED',
          customer: 'cus_9',
          billingType: 'PIX',
          value: 320.5,
          netValue: 315.2,
          dueDate: '2026-12-10',
          paymentDate: '2026-12-09',
          externalReference: 'pedido-9981',
          invoiceNumber: 'inv_123',
        },
      },
      headers: headersAsaas(),
    });
    assertEquals(r.status, 200);
    assertEquals(r.corpo, { success: true });

    const orfao = banco.tabelas.asaas_payments.find((p) => p.asaas_id === 'pay_sem_titulo');
    assertEquals(!!orfao, true);
    assertEquals(orfao?.status, 'RECEIVED');
    assertEquals(orfao?.tipo, 'pix');
    assertEquals(orfao?.valor, 320.5);
    assertEquals(orfao?.data_pagamento, '2026-12-09');

    // O número do título vai para a coluna que a tela lê (`nosso_numero`).
    assertEquals((orfao as Record<string, unknown> | undefined)?.nosso_numero, 'inv_123');
    // Empresa é obrigatória no banco e o cliente é o id local, não o `cus_…`.
    assertEquals(orfao?.empresa_id, 'emp-2');
    assertEquals(orfao?.asaas_customer_id, 'cli-9');

    // O banco simulado aceita qualquer coluna; o de verdade recusa a inexistente.
    const tipos = await Deno.readTextFile(
      new URL('../../../src/integrations/supabase/types.ts', import.meta.url)
    );
    const bloco = tipos.match(/\n {6}asaas_payments: \{\s*Row: \{([\s\S]*?)\n {8}\}/)?.[1] ?? '';
    const colunas = new Set([...bloco.matchAll(/^\s*(\w+)\??:/gm)].map((m) => m[1]));
    assertEquals(colunas.has('empresa_id'), true);
    const enviado = banco.de('asaas_payments', 'insert')[0].args as Record<string, unknown>;
    assertEquals(
      Object.keys(enviado).filter((c) => !colunas.has(c)),
      []
    );

    assertEquals(banco.de('asaas_audit_trail', 'insert').length, 1);
    // Ordem completa prova que o órfão é registrado e o evento NÃO é descartado
    // (antes não havia nenhum insert de asaas_payments nem de auditoria).
    assertEquals(
      banco.chamadas.map((c) => c.alvo + ':' + c.operacao),
      [
        'rate_limit_check:rpc',
        'webhook_claim:rpc',
        'asaas_payments:select',
        'asaas_customers:select',
        'asaas_payments:insert',
        'asaas_audit_trail:insert',
        'webhook_mark_success:rpc',
      ]
    );
  }
);

Deno.test('Asaas Webhook: COB-06 evento que não é baixa não cria pagamento órfão', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, {
    body: {
      id: 'evt_venc',
      event: 'PAYMENT_OVERDUE',
      payment: { id: 'pay_desconhecido', status: 'OVERDUE' },
    },
    headers: headersAsaas(),
  });
  assertEquals(r.corpo, { success: true });
  assertEquals(
    banco.tabelas.asaas_payments.some((p) => p.asaas_id === 'pay_desconhecido'),
    false
  );
});

const eventoOrfao = (customer?: string) => ({
  id: 'evt_orfao_2',
  event: 'PAYMENT_RECEIVED',
  payment: { id: 'pay_novo', status: 'RECEIVED', customer, value: 10 },
});

Deno.test('Asaas Webhook: COB-06 cliente desconhecido usa a única empresa ativa', async () => {
  const { handler, banco } = cenarioAsaas({
    banco: {
      tabelas: {
        asaas_payments: [],
        asaas_customers: [],
        empresas: [
          { id: 'emp-1', ativo: true },
          { id: 'emp-velha', ativo: false },
        ],
      },
    },
  });
  const r = await invoke(handler, { body: eventoOrfao('cus_x'), headers: headersAsaas() });
  assertEquals(r.corpo, { success: true });
  assertEquals(banco.tabelas.asaas_payments[0].empresa_id, 'emp-1');
  assertEquals(banco.tabelas.asaas_payments[0].asaas_customer_id, null);
});

Deno.test('Asaas Webhook: COB-06 sem empresa identificável não grava nem dá sucesso', async () => {
  const { handler, banco } = cenarioAsaas();
  const r = await invoke(handler, { body: eventoOrfao('cus_x'), headers: headersAsaas() });
  assertEquals((r.corpo as { success: boolean }).success, false);
  assertEquals(banco.de('asaas_payments', 'insert').length, 0);
  assertEquals(banco.de('webhook_mark_success', 'rpc').length, 0);
});
