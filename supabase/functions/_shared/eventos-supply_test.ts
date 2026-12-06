/**
 * RB-009 — contrato do `pagamento.solicitado` do Supply com o recebedor do kit
 * de eventos (`eventos-inbox`, cópia do promo-tarefas).
 *
 * O corpo abaixo tem as MESMAS chaves de `registrar_pedido_pagamento` do
 * Supply (PR Supply #865, `integration_outbox.payload`), serializado como o
 * Postgres serializa (`ocorrido_em` com microssegundos, números JSON).
 *
 * Diferença registrada: o `process-outbox` do Supply envia SEM assinatura
 * (só `Content-Type`). O recebedor recusa (401) até o Supply assinar com
 * `x-webhook-signature` + `x-timestamp` (kit RB-004).
 */
import { assertEquals } from 'jsr:@std/assert@1';
import { cabecalhosAssinados } from './promo-tarefas/assinatura.ts';
import { criarHandlerRecebedor, type Envelope } from './promo-tarefas/eventos.ts';

const SEGREDO = 'segredo-de-teste-supply-finance';
const OC = '5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10';

const corpoDoSupply = {
  evento_id: '0c3f9b7e-2a41-4d1a-8f0e-7a1b2c3d4e5f',
  tipo: 'pagamento.solicitado',
  versao: 1,
  origem: 'promo_supply',
  ocorrido_em: '2026-12-06T22:47:00.123456+00:00',
  idempotency_key: `pagamento.solicitado:${OC}`,
  dados: {
    compra: { id: OC, numero: 'OC-2026-0001', valor_total: 1000.01, moeda: 'BRL' },
    favorecido: {
      tipo: 'fornecedor',
      fornecedor_id: '7d6c5b4a-3f2e-4d1c-8b0a-9f8e7d6c5b4a',
      cnpj: '11.222.333/0001-81',
      razao_social: 'Fabrica de Canecas Ltda',
    },
    empresa_pagadora: {
      tenant_id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      cnpj: '12345678000199',
      razao_social: 'Promo Brindes',
      empresa_codigo: 'PB',
    },
    banco_pagador: 'inter',
    centro_custo: null,
    prioridade: 'diaria',
    forma_pagamento: 'pix',
    solicitante_id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b',
    parcelas: [
      {
        parcela: 1,
        idempotency_key: `${OC}:1`,
        pagamento_id: 'aa11bb22-cc33-4d44-8e55-ff6677889900',
        numero: 'PAG-0001',
        percentual: 50,
        valor: 500.01,
        gatilho: 'entrada',
        vencimento: '2026-12-06',
      },
      {
        parcela: 2,
        idempotency_key: `${OC}:2`,
        pagamento_id: 'bb22cc33-dd44-4e55-8f66-007788990011',
        numero: 'PAG-0002',
        percentual: 50,
        valor: 500.0,
        gatilho: 'triagem_aprovada',
        vencimento: '2027-01-05',
      },
    ],
  },
};
const CORPO = JSON.stringify(corpoDoSupply);

function recebedor() {
  const recebidos: Envelope[] = [];
  const handler = criarHandlerRecebedor({
    segredos: [SEGREDO],
    caixa: {
      receber(envelope) {
        const novo = !recebidos.some((e) => e.evento_id === envelope.evento_id);
        recebidos.push(envelope);
        return Promise.resolve(novo);
      },
    },
    logErro: () => {},
  });
  return { handler, recebidos };
}

const post = (headers: Record<string, string>) =>
  new Request('http://localhost/eventos-inbox', { method: 'POST', headers, body: CORPO });

Deno.test('envelope do Supply assinado entra inteiro no recebedor do kit', async () => {
  const { handler, recebidos } = recebedor();
  const res = await handler(post(await cabecalhosAssinados(SEGREDO, CORPO)));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: true, repetido: false });
  assertEquals(recebidos.length, 1);
  const e = recebidos[0];
  assertEquals(e.tipo, 'pagamento.solicitado');
  assertEquals(e.origem, 'promo_supply');
  assertEquals(e.ocorrido_em, corpoDoSupply.ocorrido_em);
  // Sem `ids` no Supply: a OC é lida de dados.compra.id pelo Finance.
  assertEquals(e.ids, {});
  assertEquals(e.dados, corpoDoSupply.dados);
});

Deno.test('o mesmo evento reenviado responde 200 como repetido', async () => {
  const { handler } = recebedor();
  await handler(post(await cabecalhosAssinados(SEGREDO, CORPO)));
  const res = await handler(post(await cabecalhosAssinados(SEGREDO, CORPO)));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: true, repetido: true });
});

Deno.test('como o process-outbox do Supply envia hoje (sem assinatura): 401', async () => {
  const { handler, recebidos } = recebedor();
  const res = await handler(post({ 'Content-Type': 'application/json' }));
  assertEquals(res.status, 401);
  assertEquals(await res.json(), { erro: 'sem_assinatura' });
  assertEquals(recebidos.length, 0);
});

Deno.test('assinatura com outro segredo ou carimbo velho: 401', async () => {
  const { handler, recebidos } = recebedor();
  const errada = await handler(post(await cabecalhosAssinados('outro-segredo', CORPO)));
  assertEquals(errada.status, 401);
  await errada.body?.cancel();
  const velha = await handler(
    post(await cabecalhosAssinados(SEGREDO, CORPO, Date.now() - 10 * 60 * 1000))
  );
  assertEquals(velha.status, 401);
  assertEquals(await velha.json(), { erro: 'fora_da_janela' });
  assertEquals(recebidos.length, 0);
});

Deno.test('sem o segredo configurado na edge recusa tudo (falha fechada)', async () => {
  const handler = criarHandlerRecebedor({
    segredos: [],
    caixa: { receber: () => Promise.resolve(true) },
    logErro: () => {},
  });
  const res = await handler(post(await cabecalhosAssinados(SEGREDO, CORPO)));
  assertEquals(res.status, 500);
  await res.body?.cancel();
});
