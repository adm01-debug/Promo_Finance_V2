-- ============================================================
-- Guarda estatica: quorum de aprovacao respeita a faixa de valor
-- (migration 20261221120000_quorum_aprovacao_por_faixa_de_valor.sql)
-- ------------------------------------------------------------
-- pgTAP ESTATICO e BLOQUEANTE: le pg_get_functiondef do banco em que roda e
-- nao escreve nada. Cobre o furo encontrado na auditoria de 2026-12-05
-- (item 49): a RPC e o gatilho liam o quorum com ORDER BY valor_minimo_aprovacao
-- ASC, entao a faixa com 2 aprovadores acima de R$ 50.000 nunca valia.
--
--   * aprovacao e gatilho delegam ao helper private.quorum_aprovacao(v_empresa_id, valor)
--   * nenhuma das duas volta a escolher a faixa por ORDER BY ... ASC LIMIT 1
--   * o helper escolhe a faixa mais alta cujo piso o valor alcanca
--
-- Como rodar:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f supabase/tests/sql/guarda_quorum_aprovacao_por_faixa.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(4);

CREATE TEMP TABLE _def AS
SELECT p.proname,
       pg_get_functiondef(p.oid) AS src
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE (n.nspname = 'public' AND p.proname = 'aprovar_solicitacao_pagamento')
    OR (n.nspname = 'private' AND p.proname IN ('contas_pagar_alcada_aprovacao', 'quorum_aprovacao'));

SELECT is(
  (SELECT count(*) FROM _def WHERE proname IN ('aprovar_solicitacao_pagamento', 'contas_pagar_alcada_aprovacao')),
  2::bigint, 'aprovacao e gatilho existem no banco');

SELECT ok(
  (SELECT bool_and(src LIKE '%private.quorum_aprovacao(%')
     FROM _def WHERE proname IN ('aprovar_solicitacao_pagamento', 'contas_pagar_alcada_aprovacao')),
  'aprovacao e gatilho usam private.quorum_aprovacao (mesma regra nos dois caminhos)');

SELECT ok(
  (SELECT bool_and(src NOT LIKE '%ORDER BY cf.valor_minimo_aprovacao ASC%')
     FROM _def WHERE proname IN ('aprovar_solicitacao_pagamento', 'contas_pagar_alcada_aprovacao')),
  'nenhum dos dois volta a pegar sempre a faixa mais baixa (ORDER BY ... ASC LIMIT 1)');

SELECT ok(
  (SELECT src LIKE '%cobre DESC%' AND src LIKE '%da_empresa%'
     FROM _def WHERE proname = 'quorum_aprovacao'),
  'helper escolhe a faixa mais alta alcancada, com a faixa da empresa na frente da global');

SELECT * FROM finish();

ROLLBACK;
