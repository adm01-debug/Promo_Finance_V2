// Reenvio do dispatcher do Champions: o mesmo pedido pode chegar mais de uma
// vez, e o pedido pode mudar de valor/vencimento antes do pagamento. Portado da
// PR #770 (receber-venda) para a função unica do fluxo.
import { assertEquals } from "jsr:@std/assert@1";
import { createHandler } from "./index.ts";
import {
  fakeEnv,
  fakeSupabase,
  hmacHex,
} from "../_shared/testing/contract-harness.ts";

const SEGREDO = "segredo-de-teste-suficientemente-longo-123456";
const URL_FN = "https://fake.supabase.co/functions/v1/receber-venda-aprovada";

const corpoValido = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    event: "venda.aprovada",
    correlation_key: "pedido:1",
    payload: {
      pedido_id: "1",
      pedido_numero: "ORC-1",
      valor_total: 1500.5,
      vencimento: "2027-03-01",
      cliente: { nome: "ACME", cnpj: "12.345.678/0001-90" },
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
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": `sha256=${await hmacHex(SEGREDO, corpo)}`,
      },
      body: corpo,
    }),
  );
}

const titulos = (banco: ReturnType<typeof fakeSupabase>) =>
  banco.tabelas.contas_receber as Record<string, unknown>[];

Deno.test("receber-venda-aprovada: 401 sem assinatura", async () => {
  const banco = bancoNovo();
  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv({ CHAMPIONS_VENDA_WEBHOOK_SECRET: SEGREDO }).get,
  });
  const res = await handler(
    new Request(URL_FN, { method: "POST", body: corpoValido() }),
  );
  assertEquals(res.status, 401);
});

Deno.test("receber-venda-aprovada: 422 com payload fora do contrato", async () => {
  const corpo = JSON.stringify({
    event: "venda.aprovada",
    correlation_key: "k",
    payload: {},
  });
  const res = await chamar(corpo, bancoNovo());
  assertEquals(res.status, 422);
});

Deno.test("receber-venda-aprovada: abre titulo novo com origem promo_champions", async () => {
  const banco = bancoNovo();
  const res = await chamar(corpoValido(), banco);
  assertEquals(res.status, 201);
  const criado = titulos(banco)[0];
  assertEquals(criado.origem, "promo_champions");
  assertEquals(criado.pedido_numero, "ORC-1");
  assertEquals(criado.valor, 1500.5);
  assertEquals(criado.status, "pendente");
});

Deno.test("receber-venda-aprovada: reenvio com o mesmo valor nao duplica", async () => {
  const banco = bancoNovo();
  await chamar(corpoValido(), banco);
  const res = await chamar(corpoValido(), banco);
  assertEquals(res.status, 200);
  assertEquals(titulos(banco).length, 1);
  assertEquals((await res.json()).status, "idempotent_replay");
});

Deno.test("receber-venda-aprovada: pedido pendente com valor novo e atualizado", async () => {
  const banco = bancoNovo();
  await chamar(corpoValido(), banco);
  const res = await chamar(corpoValido({ valor_total: 1800 }), banco);
  assertEquals(res.status, 200);
  assertEquals(titulos(banco).length, 1);
  assertEquals(titulos(banco)[0].valor, 1800);
});

Deno.test("receber-venda-aprovada: titulo ja recebido nao e tocado", async () => {
  const banco = bancoNovo();
  await chamar(corpoValido(), banco);
  titulos(banco)[0].status = "recebido";
  const res = await chamar(corpoValido({ valor_total: 9999 }), banco);
  assertEquals(res.status, 200);
  assertEquals(titulos(banco)[0].valor, 1500.5);
});
