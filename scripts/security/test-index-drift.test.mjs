import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APELIDOS,
  AUSENCIAS_CONHECIDAS,
  INALCANCAVEIS,
  avaliarIndices,
  declaracoesFinanceirasNaoExplicadas,
  definicaoEsperada,
  normalizarDefinicao,
} from "./index-drift.mjs";
import { avaliarDeclaracoes, lerBancoMedido, lerMigrations } from "./test-index-drift.mjs";

const banco = lerBancoMedido();

const porNome = (assercoes, nome) => assercoes.find((a) => a.nome === nome);

test("produção medida em 2026-12-05 passa em todos os apelidos", () => {
  const assercoes = avaliarIndices(banco);
  const apelidos = assercoes.filter((a) => a.nome.startsWith("apelido."));
  assert.equal(apelidos.length, APELIDOS.length);
  for (const a of apelidos) assert.ok(a.passa, `${a.nome}: ${a.atual} != ${a.esperado}`);
});

test("apelido reprova quando o índice real muda de coluna", () => {
  const alterado = banco.map((l) =>
    l.indice === "idx_contas_receber_cliente_id"
      ? { ...l, definicao: "CREATE INDEX idx_contas_receber_cliente_id ON public.contas_receber USING btree (empresa_id)" }
      : l,
  );
  const a = porNome(avaliarIndices(alterado), "apelido.idx_contas_receber_cliente");
  assert.equal(a.passa, false);
  assert.match(a.detalhe, /divergiu/);
});

test("apelido reprova quando o índice real some", () => {
  const sem = banco.filter((l) => l.indice !== "idx_movimentacoes_empresa_id");
  const a = porNome(avaliarIndices(sem), "apelido.idx_movimentacoes_empresa_id_fk");
  assert.equal(a.passa, false);
  assert.equal(a.atual, "ausente");
});

test("a lista de ausências só tem as FKs das migrations ainda não aplicadas", () => {
  assert.deepEqual(
    AUSENCIAS_CONHECIDAS.map((a) => a.declarado).sort(),
    [
      "idx_contas_pagar_transacao_conciliada_id_fk",
      "idx_movimentacoes_conta_pagar_id",
      "idx_movimentacoes_conta_receber_id",
      "idx_movimentacoes_transferencia_id_fk",
      "idx_transacoes_bancarias_categoria_id_fk",
    ],
  );
  // Cada ausência aponta a etapa dona: quando a migration dona for aplicada,
  // a entrada sai da lista e o drift volta a reprovar.
  for (const ausencia of AUSENCIAS_CONHECIDAS) {
    assert.match(ausencia.etapa, /^\d+-\d+$/, `${ausencia.declarado} sem etapa dona`);
  }
});

test("o índice da etapa 144 existe no banco medido e não é contado como drift", () => {
  const idx = banco.filter((l) => l.indice === "idx_transacoes_bancarias_status");
  assert.equal(idx.length, 1, "idx_transacoes_bancarias_status ausente do snapshot medido");
  assert.match(idx[0].definicao, /USING btree \(status\)/);
  assert.match(idx[0].definicao, /WHERE \(status <> 'conciliado'/);
  assert.deepEqual(avaliarDeclaracoes(lerMigrations(), banco), []);
});

test("inalcançável reprova se o índice aparecer no banco", () => {
  assert.equal(porNome(avaliarIndices(banco), "inalcancavel.idx_contas_pagar_frete").passa, true);
  const criado = [
    ...banco,
    { tabela: "contas_pagar", indice: "idx_contas_pagar_frete", definicao: "CREATE INDEX idx_contas_pagar_frete ON public.contas_pagar USING btree (is_frete)" },
  ];
  assert.equal(porNome(avaliarIndices(criado), "inalcancavel.idx_contas_pagar_frete").passa, false);
});

test("normalização ignora schema, aspas, parênteses, caixa e cast do predicado", () => {
  const a = normalizarDefinicao(
    "CREATE UNIQUE INDEX i ON public.t USING btree (empresa_id, data) NULLS NOT DISTINCT WHERE (((status)::text <> 'cancelado'::text))",
  );
  const b = normalizarDefinicao(
    "CREATE UNIQUE INDEX j ON t USING btree (empresa_id,data) NULLS NOT DISTINCT WHERE ((status <> 'cancelado'))",
  );
  assert.equal(a, b);
  assert.equal(definicaoEsperada("btree (empresa_id)"), "btreeempresa_id");
});

test("índice de FK declarado e ausente no banco reprova", () => {
  const sql = "CREATE INDEX IF NOT EXISTS idx_contas_pagar_conta_id ON public.contas_pagar (conta_id);";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), ["idx_contas_pagar_conta_id"]);
});

test("índice de FK declarado e presente no banco não reprova", () => {
  const sql = "CREATE INDEX IF NOT EXISTS idx_contas_pagar_empresa_id ON public.contas_pagar (empresa_id);";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), []);
});

test("índice dentro de DO $$ ... $$ não confunde o leitor do ON", () => {
  const sql =
    "DO $$ BEGIN CREATE INDEX IF NOT EXISTS idx_contas_receber_nova_id_fk ON public.contas_receber (nova_id); END $$;";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), ["idx_contas_receber_nova_id_fk"]);
});

test("índice de filtro novo em tabela financeira não é escopo deste gate", () => {
  const sql = "CREATE INDEX IF NOT EXISTS idx_contas_pagar_novo ON public.contas_pagar (status);";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), []);
});

test("índice fora das tabelas financeiras não é escopo deste gate", () => {
  const sql = "CREATE INDEX IF NOT EXISTS idx_outra_id_fk ON public.outra_tabela (outra_id);";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), []);
});

test("nome de tabela contido em nome de índice não é confundido", () => {
  const sql = "CREATE INDEX IF NOT EXISTS idx_x_id_fk ON public.acordos_parcelamento_contas_pagar_id_fk (x_id);";
  assert.deepEqual(declaracoesFinanceirasNaoExplicadas(sql, banco), []);
});

test("as listas não se contradizem e as migrations atuais passam", () => {
  const entre = (a, b) =>
    a.filter((x) => b.some((y) => y.declarado === x.declarado)).map((x) => x.declarado);
  assert.deepEqual(entre(APELIDOS, INALCANCAVEIS), [], "apelido e inalcançável no mesmo nome");
  assert.deepEqual(entre(AUSENCIAS_CONHECIDAS, INALCANCAVEIS), [], "ausência e inalcançável no mesmo nome");
  assert.equal(new Set(APELIDOS.map((a) => a.declarado)).size, APELIDOS.length);
  assert.deepEqual(avaliarDeclaracoes(lerMigrations(), banco), []);
});

test("o snapshot medido tem as quatro tabelas financeiras", () => {
  for (const t of ["contas_pagar", "contas_receber", "movimentacoes", "transacoes_bancarias"]) {
    assert.ok(banco.some((l) => l.tabela === t), `sem índices medidos de ${t}`);
  }
});
