-- ============================================================
-- pgTAP (estatico): `avaliar_regras_duplicidade_pagar` precisa conviver com
-- os dois tipos reais de `campos_validacao`:
--   * `regras_duplicidade`        -> text[]  (20260519131227)
--   * `configuracoes_duplicidade` -> jsonb   (20260518173107)
-- A versao antiga chamava `jsonb_typeof(r.campos_validacao)` sobre text[], o
-- que derrubava TODO INSERT em `contas_pagar` com
-- "function jsonb_typeof(text[]) does not exist".
--
-- Migration sob teste: 20261222110000_coleta_autorizada_e_duplicidade_tipo_array.sql
--   psql "$DATABASE_URL" -f supabase/tests/sql/avaliar_regras_duplicidade_tipo_array.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(4);

SELECT ok(
  (SELECT prosrc NOT LIKE '%jsonb_typeof(r.campos_validacao)%'
     FROM pg_proc
    WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
  'regras_duplicidade (text[]) nao passa por jsonb_typeof');

SELECT ok(
  (SELECT prosrc LIKE '%jsonb_typeof(c.campos_validacao)%'
     FROM pg_proc
    WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
  'configuracoes_duplicidade (jsonb) converte pelo jsonb_typeof');

SELECT is(
  (SELECT data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'configuracoes_duplicidade'
      AND column_name = 'campos_validacao'),
  'jsonb',
  'configuracoes_duplicidade.campos_validacao e jsonb no ambiente real');

SELECT ok(
  (SELECT prosrc LIKE '%jsonb_array_elements_text%'
     FROM pg_proc
    WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
  'o legado converte jsonb para array nativo, sem cast direto');

SELECT * FROM finish();
ROLLBACK;
