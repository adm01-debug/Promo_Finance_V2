// O dispatcher do Champions enfileira o payload com as grafias `order_id`,
// `order_number`, `cliente_nome` e `total` — ver o trigger
// Promo_Champions_V2.1/supabase/migrations/20261211120000_sales_outbox_para_finance.sql.
// Antes desta correção o envelope real voltava 422 ("informe os_id ou
// pedido_id") e nenhuma venda aprovada virava título a receber.
import { assertEquals } from 'jsr:@std/assert@1';
import { createHandler } from './index.ts';
import { fakeEnv, fakeSupabase, hmacHex } from '../_shared/testing/contract-harness.ts';

const SEGREDO = 'segredo-de-teste-suficientemente-longo-123456';
const URL_FN = 'https://fake.supabase.co/functions/v1/receber-venda-aprovada';

const corpoChampions = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    event: 'venda.aprovada',
    correlation_key: '11111111-1111-1111-1111-111111111111',
    payload: {
      event: 'venda.aprovada',
      order_id: '22222222-2222-2222-2222-222222222222',
      order_number: 'PED-2026-0417',
      cliente_nome: 'ACME Brindes LTDA',
      total: 4820.75,
      ...extra,
    },
  });

function bancoNovo() {
  return fakeSupabase({ tabelas: { vendas_recebidas: [] } });
}

async function chamar(corpo: string, banco: ReturnType<typeof fakeSupabase>) {
  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv({ CHAMPIONS_VENDA_WEBHOOK_SECRET: SEGREDO }).get,
  });
  return await handler(
    new Request(URL_FN, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-webhook-signature': `sha256=${await hmacHex(SEGREDO, corpo)}`,
      },
      body: corpo,
    })
  );
}

const titulos = (banco: ReturnType<typeof fakeSupabase>) =>
  banco.tabelas.contas_receber as Record<string, unknown>[];

Deno.test('contrato champions: envelope do sales_outbox abre titulo', async () => {
  const banco = bancoNovo();
  const res = await chamar(corpoChampions(), banco);
  assertEquals(res.status, 201);
  const criado = titulos(banco)[0];
  assertEquals(criado.origem, 'promo_champions');
  assertEquals(criado.pedido_numero, 'PED-2026-0417');
  assertEquals(criado.cliente_nome, 'ACME Brindes LTDA');
  assertEquals(criado.valor, 4820.75);
  assertEquals(criado.status, 'pendente');
});

Deno.test('contrato champions: reenvio do mesmo order_id nao duplica', async () => {
  const banco = bancoNovo();
  await chamar(corpoChampions(), banco);
  const res = await chamar(corpoChampions(), banco);
  assertEquals(res.status, 200);
  assertEquals(titulos(banco).length, 1);
  assertEquals((await res.json()).status, 'idempotent_replay');
});

Deno.test('contrato champions: order_id tem precedencia menor que os_id', async () => {
  const banco = bancoNovo();
  const res = await chamar(corpoChampions({ os_id: '99', valor_total: 10 }), banco);
  assertEquals(res.status, 201);
  // `os_id` continua sendo a chave quando os dois chegam, e `valor_total`
  // continua na frente de `total`.
  assertEquals(titulos(banco)[0].valor, 10);
});

Deno.test('contrato champions: sem nenhum identificador segue 422', async () => {
  const corpo = JSON.stringify({
    event: 'venda.aprovada',
    correlation_key: 'k',
    payload: { cliente_nome: 'ACME', total: 1 },
  });
  const res = await chamar(corpo, bancoNovo());
  assertEquals(res.status, 422);
});
