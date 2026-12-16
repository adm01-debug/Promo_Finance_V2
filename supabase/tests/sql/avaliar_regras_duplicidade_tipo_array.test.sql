-- ============================================================
-- pgTAP (estático): `avaliar_regras_duplicidade_pagar` não chama
-- `jsonb_typeof` sobre `campos_validacao` — as duas tabelas guardam `text[]`
-- e `jsonb_typeof(text[])` não existe, derrubando TODO INSERT em
-- `contas_pagar` (o pedido de pagamento do Supply nunca virava conta).
--
-- Migration sob teste: 20261222110000_coleta_autorizada_e_duplicidade_tipo_array.sql
--   psql "$DATABASE_URL" -f supabase/tests/sql/avaliar_regras_duplicidade_tipo_array.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(3);

SELECT ok(
  (SELECT prosrc NOT LIKE '%jsonb_typeof(c.campos_validacao)%'
     FROM pg_proc
    WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
  'avaliar_regras_duplicidade_pagar não usa jsonb_typeof sobre campos_validacao (text[])');

SELECT is(
  (SELECT data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'configuracoes_duplicidade'
      AND column_name = 'campos_validacao'),
  'ARRAY',
  'configuracoes_duplicidade.campos_validacao continua text[] (o cast é o correto)');

SELECT ok(
  (SELECT prosrc LIKE '%campos_validacao::text[]%'
     FROM pg_proc
    WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
  'o legado lê o array nativo com cast, sem conversão jsonb');

SELECT * FROM finish();
ROLLBACK;
