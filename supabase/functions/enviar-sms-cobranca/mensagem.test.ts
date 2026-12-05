import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import {
  LIMITE_SMS,
  montarMensagem,
  normalizarTelefoneE164,
} from "./mensagem.ts";

Deno.test("sms: normaliza as formas em que o telefone chega do cadastro", () => {
  const esperado = "+5511987654321";
  for (
    const entrada of [
      "(11) 98765-4321",
      "11987654321",
      "5511987654321",
      "+55 11 98765-4321",
      "+5511987654321",
      "11 9 8765-4321",
    ]
  ) {
    assertEquals(
      normalizarTelefoneE164(entrada),
      esperado,
      `falhou para ${entrada}`,
    );
  }
});

Deno.test("sms: recusa vazio, fixo e número curto em vez de inventar destino", () => {
  for (
    const entrada of [
      "",
      "   ",
      "(11) 3456-7890",
      "119876543",
      "119876543210",
      "abc",
    ]
  ) {
    assertEquals(
      normalizarTelefoneE164(entrada),
      null,
      `deveria recusar ${entrada}`,
    );
  }
});

Deno.test("sms: recusa DDD inválido", () => {
  assertEquals(normalizarTelefoneE164("00987654321"), null);
  assertEquals(normalizarTelefoneE164("11987654321"), "+5511987654321");
});

Deno.test("sms: mensagem traz cliente, valor e vencimento", () => {
  const texto = montarMensagem({
    cliente_nome: "Maria Aparecida Souza",
    descricao: "Serviço de manutenção",
    valor: 1250.5,
    data_vencimento: "2026-12-10",
  });
  assertMatch(texto, /Ola Maria!/);
  assertMatch(texto, /R\$\s*1\.250,50/);
  assertMatch(texto, /10\/12\/2026/);
  assertMatch(texto, /regularize/i);
});

Deno.test("sms: mensagem nunca passa do limite de um segmento", () => {
  const texto = montarMensagem({
    cliente_nome: "Cliente Com Nome Muito Longo Para Testar O Corte",
    descricao:
      "Descrição igualmente longa que deveria ser cortada antes de estourar o segmento",
    valor: 999999.99,
    data_vencimento: "2026-12-10",
  });
  assert(texto.length <= LIMITE_SMS, `texto tem ${texto.length} caracteres`);
});

Deno.test('sms: dados ausentes não viram "R$ NaN" nem data inválida', () => {
  const texto = montarMensagem({
    cliente_nome: null,
    descricao: null,
    valor: null,
    data_vencimento: null,
  });
  assertMatch(texto, /Ola Cliente!/);
  assert(!texto.includes("NaN"), texto);
  assert(!texto.includes("undefined"), texto);
});
