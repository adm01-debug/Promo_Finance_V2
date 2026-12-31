-- Volta de 20261229192000_espera_apos_senha_errada.sql (PR #1438).
--
-- NAO e migration: fica em supabase/volta/ e roda so quando alguem decide desfazer.
-- Se estivesse em supabase/migrations/, viraria a proxima mudanca e anularia a
-- propria 190200.
--
-- O que a 190200 fez e o que esta volta desfaz:
--   1. criou public.tentativa_de_entrada(text, inet, text)  -> apaga
--   2. revogou EXECUTE de PUBLIC/anon/authenticated em
--      r2top5_registra_tentativa_falha e is_user_locked     -> NAO devolve
--   3. converteu login_attempts.ip_address de text para inet
--      (so quando ainda era text)                           -> NAO desfaz
--
-- Itens 2 e 3 ficam de fora de proposito, medido em producao
-- (bwwbeyolnnzppeuhgkcd, 30/12/2026, so SELECT):
--   * login_attempts.ip_address JA E inet no ar. Voltar para text apagaria o
--     tipo que o #1328 (924b5d23) fixou e que o teto sem IP depende.
--   * o fechamento de EXECUTE a anon/authenticated tambem veio do #1328. Devolver
--     reabriria as RPCs a visitante e logado. A 190200 so repetiu o fechamento.
\set ON_ERROR_STOP on

BEGIN;

-- Guarda: nenhuma outra rotina pode chamar a funcao nova.
DO $guarda$
DECLARE
  v_deps text;
BEGIN
  IF to_regprocedure('public.tentativa_de_entrada(text,inet,text)') IS NULL THEN
    RETURN;
  END IF;
  SELECT string_agg(n.nspname || '.' || p.proname, ', ')
    INTO v_deps
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.proname <> 'tentativa_de_entrada'
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND p.prosrc ~* 'tentativa_de_entrada\s*\(';
  IF v_deps IS NOT NULL THEN
    RAISE EXCEPTION
      'tentativa_de_entrada ainda e chamada por: %. NAO remove a funcao.', v_deps;
  END IF;
END
$guarda$;

DROP FUNCTION IF EXISTS public.tentativa_de_entrada(text, inet, text);

COMMIT;
