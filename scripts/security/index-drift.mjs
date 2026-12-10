#!/usr/bin/env node

/**
 * Drift de índice do caminho financeiro: o que as migrations DECLARAM x o que
 * existe no banco, comparado por DEFINIÇÃO (colunas e predicado), não por nome.
 *
 * Medido em produção em 2026-12-05: as quatro tabelas financeiras têm 21
 * índices de FK e cobrem 100% das chaves estrangeiras — declarar um índice de
 * FK que "não aparece com o mesmo nome" não é drift. O drift que este gate
 * impede é o contrário: migration nova que declara índice de FK que o banco
 * não tem e que ninguém explica.
 *
 * Consumido por:
 * - scripts/integrity/18_drift_indices.sql (mede o banco, formato
 *   `nome<TAB>pass|fail<TAB>esperado<TAB>atual<TAB>detalhe` do run.sh);
 * - scripts/security/test-index-drift.mjs (gate estático das migrations);
 * - scripts/security/index-drift-medido.json (pg_indexes das tabelas
 *   financeiras medido em produção em 2026-12-05, base do gate estático).
 */

export const TABELAS = Object.freeze([
  "contas_pagar",
  "contas_receber",
  "movimentacoes",
  "transacoes_bancarias",
]);

/**
 * Nome declarado -> índice real que o cobre, com a definição medida em
 * produção (pg_indexes) em 2026-12-05. O `definicao` é literal: se o índice
 * real mudar de coluna ou de predicado, o gate volta a reprovar.
 *
 * Medido em 2026-12-05: 20261101120300_fk_indexes_contas.sql e
 * 20261117225000_indices_recuperados_da_445.sql declaram alguns destes nomes
 * que nunca foram criados; o índice com sufixo _id cobre a mesma coluna.
 */
export const APELIDOS = Object.freeze([
  {
    declarado: "idx_contas_pagar_data_vencimento",
    tabela: "contas_pagar",
    real: "idx_contas_pagar_vencimento",
    definicao: "btree (data_vencimento)",
  },
  {
    declarado: "idx_contas_pagar_empresa",
    tabela: "contas_pagar",
    real: "idx_contas_pagar_empresa_id",
    definicao: "btree (empresa_id)",
  },
  {
    declarado: "idx_contas_pagar_fornecedor",
    tabela: "contas_pagar",
    real: "idx_contas_pagar_fornecedor_id",
    definicao: "btree (fornecedor_id)",
  },
  {
    declarado: "idx_contas_pagar_fornecedor_id_fk",
    tabela: "contas_pagar",
    real: "idx_contas_pagar_fornecedor_id",
    definicao: "btree (fornecedor_id)",
  },
  {
    declarado: "idx_contas_receber_cliente",
    tabela: "contas_receber",
    real: "idx_contas_receber_cliente_id",
    definicao: "btree (cliente_id)",
  },
  {
    declarado: "idx_contas_receber_data_vencimento",
    tabela: "contas_receber",
    real: "idx_contas_receber_vencimento",
    definicao: "btree (data_vencimento)",
  },
  {
    declarado: "idx_contas_receber_empresa",
    tabela: "contas_receber",
    real: "idx_contas_receber_empresa_id",
    definicao: "btree (empresa_id)",
  },
  {
    declarado: "idx_movimentacoes_conta_bancaria_id_fk",
    tabela: "movimentacoes",
    real: "idx_movimentacoes_conta_bancaria_id",
    definicao: "btree (conta_bancaria_id)",
  },
  {
    declarado: "idx_movimentacoes_empresa_id_fk",
    tabela: "movimentacoes",
    real: "idx_movimentacoes_empresa_id",
    definicao: "btree (empresa_id)",
  },
  {
    // Nome declarado igual ao real: a coluna e o índice já existem em produção
    // (a 20261205000000 reparou o drift de 20260508200043 e a 20261206160000 os
    // declara). Saiu de INALCANCAVEIS — agora é exigência de existência e de
    // definição, não de ausência.
    declarado: "idx_contas_pagar_idempotency",
    tabela: "contas_pagar",
    real: "idx_contas_pagar_idempotency",
    definicao: "btree (idempotency_key) where (idempotency_key is not null)",
  },
]);

/**
 * Nome declarado que NÃO tem como existir hoje, com o motivo medido. A
 * migration que o declara é história registrada e não é reescrita — o que o
 * gate impede é tratá-lo como índice a criar.
 */
export const INALCANCAVEIS = Object.freeze([
  {
    declarado: "idx_contas_pagar_frete",
    motivo: "coluna contas_pagar.is_frete não existe (20260508195923:29-35 só a cria se ausente)",
  },
  {
    declarado: "idx_contas_receber_categoria",
    motivo: "coluna contas_receber.categoria não existe",
  },
  {
    declarado: "idx_conciliacao_data",
    motivo: "tabela public.conciliacao_bancaria não existe (o assunto mora em transacoes_bancarias)",
  },
]);

/**
 * Ausências reais, medidas 2026-12-05. A lista é datada e só encolhe: quando a
 * etapa cria o índice, a entrada sai e o teste começa a exigir que exista.
 *
 * A etapa 144 criou idx_transacoes_bancarias_status e esvaziou a lista; os
 * três índices de FK abaixo voltaram porque a 20261206120000 declara as FKs
 * dos vínculos financeiros e ainda não foi aplicada em produção (o dono
 * aplica as migrations da PR #750). Saem quando ela entrar.
 */
export const AUSENCIAS_CONHECIDAS = Object.freeze([
  {
    tabela: "contas_pagar",
    declarado: "idx_contas_pagar_transacao_conciliada_id_fk",
    etapa: "127-135",
  },
  {
    tabela: "movimentacoes",
    declarado: "idx_movimentacoes_transferencia_id_fk",
    etapa: "127-135",
  },
  {
    tabela: "transacoes_bancarias",
    declarado: "idx_transacoes_bancarias_categoria_id_fk",
    etapa: "127-135",
  },
  // 20261205080000_conta_manual_lanca_movimentacao (etapas 116-120), resgatada
  // da branch claude/fix-gatilho-valor-pago-sinal-data-estado-261205-0900:
  // ainda nao aplicada em producao. Saem desta lista quando ela for aplicada.
  {
    tabela: "movimentacoes",
    declarado: "idx_movimentacoes_conta_pagar_id",
    etapa: "116-120",
  },
  {
    tabela: "movimentacoes",
    declarado: "idx_movimentacoes_conta_receber_id",
    etapa: "116-120",
  },
]);

export const CONHECIDOS = Object.freeze([
  ...APELIDOS.map((a) => a.declarado),
  ...INALCANCAVEIS.map((i) => i.declarado),
  ...AUSENCIAS_CONHECIDAS.map((a) => a.declarado),
]);

// O nome não pode começar com "if" — senão o grupo opcional "IF NOT EXISTS"
// casa vazio e o quantificador de nome engole a palavra IF.
const RE_DECLARA =
  /CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(?!if\b)([a-z0-9_]+)/gi;
const RE_DROPA = /DROP\s+INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+EXISTS\s+)?([a-z0-9_]+)/gi;

/**
 * O drift medido é de FK: índice de chave estrangeira que a migration declara
 * e que o banco não tem (leitura de FK sem índice próprio). Índice de filtro
 * (status, data) segue o plano das etapas 144-169 e não é escopo deste gate.
 */
export const RE_FK = /_id(?:_fk)?$/;

export function ehIndiceDeFk(nome) {
  return RE_FK.test(nome);
}

function tabelaAlvo(fragmento) {
  const m = /\bON\s+(?:ONLY\s+)?(?:(?:"?[a-z0-9_]+"?)\.)?"?([a-z0-9_]+)"?/i.exec(fragmento);
  const tabela = m ? m[1].toLowerCase() : null;
  return TABELAS.includes(tabela) ? tabela : null;
}

/**
 * Índices de FK das tabelas financeiras que a migration declara, que NÃO
 * existem no banco e que nenhuma lista acima explica.
 *
 * `existentes` são os { tabela, indice, definicao } medidos em pg_indexes
 * (mesma forma que avaliarIndices). Sem esse conjunto não há como decidir:
 * declarar índice que já existe é o caso normal.
 */
export function declaracoesFinanceirasNaoExplicadas(sql, existentes = []) {
  const noBanco = new Set(existentes.map((l) => l.indice.toLowerCase()));
  const fora = new Set();
  RE_DECLARA.lastIndex = 0;
  let m;
  while ((m = RE_DECLARA.exec(sql)) !== null) {
    const nome = m[1].toLowerCase();
    if (!ehIndiceDeFk(nome) || CONHECIDOS.includes(nome) || noBanco.has(nome)) continue;
    // Trecho curto depois do nome basta para achar o ON; procurar o ";" quebra
    // em migration com DO $$ ... ; ... $$.
    if (!tabelaAlvo(sql.slice(m.index, m.index + 400))) continue;
    fora.add(nome);
  }
  return [...fora];
}

/** Nomes que o arquivo dropa — dropar um conhecido é legítimo e não reprova. */
export function indicesDropados(sql) {
  return [...sql.matchAll(RE_DROPA)].map((m) => m[1].toLowerCase());
}

export function normalizarDefinicao(indexdef) {
  return indexdef
    .replace(/^CREATE\s+(?:UNIQUE\s+)?INDEX\s+\S+\s+ON\s+(?:\S+\.)?\S+\s+USING\s+/i, "")
    .replace(/::text/g, "")
    .replace(/[()'"\s]/g, "")
    .toLowerCase();
}

export function definicaoEsperada(definicao) {
  return normalizarDefinicao(`CREATE INDEX x ON y USING ${definicao}`);
}

/**
 * Recebe as linhas de pg_indexes do banco ({ tabela, indice, definicao }) e
 * devolve as asserções do gate, uma por índice.
 */
export function avaliarIndices(linhasDoBanco) {
  const porChave = new Map(linhasDoBanco.map((l) => [`${l.tabela}.${l.indice}`, l.definicao]));
  const assercoes = [];

  for (const a of APELIDOS) {
    const real = porChave.get(`${a.tabela}.${a.real}`);
    const esperado = definicaoEsperada(a.definicao);
    const atual = real ? normalizarDefinicao(real) : "ausente";
    assercoes.push({
      nome: `apelido.${a.declarado}`,
      passa: atual === esperado,
      esperado: `${a.real} ${esperado}`,
      atual,
      detalhe:
        atual === esperado
          ? `coberto por ${a.real}`
          : `declarado e coberto por ${a.real}, mas a definição divergiu`,
    });
  }

  for (const a of AUSENCIAS_CONHECIDAS) {
    const existe = porChave.has(`${a.tabela}.${a.declarado}`);
    assercoes.push({
      nome: `ausencia.${a.declarado}`,
      passa: !existe,
      esperado: "ausente até a etapa",
      atual: existe ? "existe" : "ausente",
      detalhe: `etapa ${a.etapa} cria; ao criar, remova a entrada de AUSENCIAS_CONHECIDAS`,
    });
  }

  for (const i of INALCANCAVEIS) {
    const existe = [...porChave.keys()].some((k) => k.endsWith(`.${i.declarado}`));
    assercoes.push({
      nome: `inalcancavel.${i.declarado}`,
      passa: !existe,
      esperado: "ausente (objeto base não existe)",
      atual: existe ? "existe" : "ausente",
      detalhe: i.motivo,
    });
  }

  return assercoes;
}
