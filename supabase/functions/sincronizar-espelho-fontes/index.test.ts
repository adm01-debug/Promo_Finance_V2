/**
 * Espelho das fontes externas (ADR-0004).
 *
 * O que este teste protege: o fluxo e mao unica e idempotente. Se alguem
 * trocar o upsert por insert, passar a escrever na fonte ou remover a chave
 * (source, source_id), o espelho duplica dado ou sobrescreve a fonte. Tem que
 * quebrar aqui antes de quebrar em producao.
 *
 * As comparacoes normalizam aspas porque o `deno fmt` as reescreve.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

const CRU = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url).pathname.replace(
    /^\/([A-Za-z]:)/,
    "$1",
  ),
);
const CODIGO = CRU.replace(/["'`]/g, "");

Deno.test("espelho: toda gravacao e upsert por (empresa_id, source, source_id)", () => {
  const chamadas = CODIGO.match(/\.upsert\(registros/g) ?? [];
  assertEquals(chamadas.length, 5, "as 5 fontes tem que gravar por upsert");

  const chaves = CODIGO.match(/onConflict: empresa_id,source,source_id/g) ?? [];
  assertEquals(
    chaves.length,
    5,
    "todo upsert tem que carregar a chave (source, source_id)",
  );
});

Deno.test("espelho: nunca escreve na fonte, so le", () => {
  for (const verbo of ["POST", "PATCH", "PUT", "DELETE"]) {
    assert(
      !CODIGO.includes(`method: ${verbo}`),
      `nao pode haver ${verbo} para a fonte`,
    );
  }
  const leituras = CODIGO.match(/rest\/v1\//g) ?? [];
  assertEquals(leituras.length, 1, "a unica saida HTTP e a leitura paginada");
});

Deno.test("espelho: registro removido na fonte vira inativo, nunca deletado", () => {
  assert(!CODIGO.includes(".delete()"), "o espelho nao apaga linha");
  assert(
    CODIGO.includes("ativo: true") || CODIGO.includes("ativo: texto"),
    "linha carrega ativo",
  );
});

Deno.test("espelho: toda linha carrega procedencia e carimbo de sync", () => {
  for (const campo of ["source:", "source_id:", "synced_at:", "dados_fonte:"]) {
    assert(CODIGO.includes(campo), `falta ${campo} no registro espelhado`);
  }
});

Deno.test("espelho: credencial ausente vira alarme registrado, nao silencio", () => {
  assert(
    CODIGO.includes("credencial da fonte ausente no ambiente"),
    "falta registrar o erro",
  );
  assert(CODIGO.includes("ultimo_erro"), "sync_fontes tem que receber o erro");
  assert(
    CODIGO.includes("ultimo_ok"),
    "sucesso tem que ser registrado separado do erro",
  );
});

Deno.test("espelho: chamada so por automacao interna", () => {
  assert(
    CODIGO.includes("exigirChamadaInterna"),
    "endpoint sem guarda interna",
  );
});

Deno.test("espelho: fonte sem credencial nao derruba as outras", () => {
  assert(
    CODIGO.includes("continue"),
    "o loop tem que seguir para a proxima fonte",
  );
  assert(CODIGO.includes("207"), "resposta parcial precisa de status proprio");
});
