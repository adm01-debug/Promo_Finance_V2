/**
 * Regras da venda aprovada (ADR-0005).
 *
 * O que este teste protege: dinheiro e data do título. Se alguém inverter a
 * precedência do valor, aceitar vencimento no passado por fuso errado ou
 * deixar de normalizar a chave de idempotência, o Financeiro cobra valor
 * errado ou duplica título — erro que só aparece no fechamento do mês.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  chaveIdempotencia,
  converterValor,
  dataVencimento,
  descricaoDoTitulo,
  valorDoTitulo,
} from "./regras.ts";

Deno.test("venda: valor aceita numero, string e string com virgula", () => {
  assertEquals(converterValor(1500), 1500);
  assertEquals(converterValor("1500.50"), 1500.5);
  assertEquals(converterValor("1500,50"), 1500.5);
  assertEquals(converterValor(" 42 "), 42);
});

Deno.test("venda: valor invalido e negativo viram nulo, nunca zero silencioso", () => {
  assertEquals(converterValor("abc"), null);
  assertEquals(converterValor(-10), null);
  assertEquals(converterValor(null), null);
  assertEquals(converterValor(""), null);
});

Deno.test("venda: liquido vence o total", () => {
  assertEquals(valorDoTitulo({ valor_liquido: 900, valor_total: 1000 }), 900);
});

Deno.test("venda: sem liquido cai no total", () => {
  assertEquals(valorDoTitulo({ valor_total: 1000 }), 1000);
});

Deno.test("venda: sem valor declarado calcula quantidade x unitario", () => {
  assertEquals(valorDoTitulo({ quantidade: 3, valor_unitario: 25.5 }), 76.5);
});

Deno.test("venda: sem nenhum valor gera titulo de zero (cortesia), nao NaN", () => {
  assertEquals(valorDoTitulo({}), 0);
});

Deno.test("venda: centavos sao arredondados, nao truncados", () => {
  assertEquals(valorDoTitulo({ valor_total: 99.999 }), 100);
});

Deno.test("venda: vencimento declarado tem precedencia", () => {
  assertEquals(
    dataVencimento(
      { vencimento: "2027-01-15", prazo_dias: 90 },
      new Date("2026-12-11T00:00:00Z"),
    ),
    "2027-01-15",
  );
});

Deno.test("venda: vencimento com hora e cortado para o dia", () => {
  assertEquals(
    dataVencimento(
      { vencimento: "2027-01-15T13:45:00Z" },
      new Date("2026-12-11T00:00:00Z"),
    ),
    "2027-01-15",
  );
});

Deno.test("venda: sem vencimento usa prazo em dias", () => {
  assertEquals(
    dataVencimento({ prazo_dias: 45 }, new Date("2026-12-11T00:00:00Z")),
    "2027-01-25",
  );
});

Deno.test("venda: prazo absurdo cai no padrao de 30 dias", () => {
  assertEquals(
    dataVencimento({ prazo_dias: 99999 }, new Date("2026-12-11T00:00:00Z")),
    "2027-01-10",
  );
});

Deno.test("venda: vira o ano corretamente", () => {
  assertEquals(
    dataVencimento({ prazo_dias: 30 }, new Date("2026-12-20T00:00:00Z")),
    "2027-01-19",
  );
});

Deno.test("venda: vencimento malformado nao derruba e cai no prazo", () => {
  assertEquals(
    dataVencimento(
      { vencimento: "15/01/2027", prazo_dias: 10 },
      new Date("2026-12-11T00:00:00Z"),
    ),
    "2026-12-21",
  );
});

Deno.test("venda: descricao carrega numero do pedido e produto", () => {
  assertEquals(
    descricaoDoTitulo({ os_number: "PED-123", produto: "Caneca branca" }),
    "Pedido PED-123 — Caneca branca",
  );
  assertEquals(descricaoDoTitulo({ os_number: "PED-123" }), "Pedido PED-123");
});

Deno.test("venda: descricao longa e truncada no limite da coluna", () => {
  const longa = descricaoDoTitulo({
    os_number: "PED-1",
    produto: "x".repeat(400),
  });
  assertEquals(longa.length <= 255, true);
});

Deno.test("venda: chave de idempotencia e estavel e inclui o evento", () => {
  assertEquals(
    chaveIdempotencia("os-1", "pedido.criado"),
    "venda:os-1:pedido.criado",
  );
  assertEquals(
    chaveIdempotencia("os-1", "pedido.criado"),
    chaveIdempotencia("os-1", "pedido.criado"),
  );
});
