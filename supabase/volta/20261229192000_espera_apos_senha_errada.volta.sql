-- Volta de 20261229192000_espera_apos_senha_errada.sql (PR #1438).
-- O que a migration fez: criou public.tentativa_de_entrada(text,inet,text) e
-- revogou EXECUTE de PUBLIC/anon/authenticated nas funcoes de controle de
-- tentativas. A volta devolve o estado original: remove a funcao nova e
-- devolve o EXECUTE que anon e authenticated tinham antes.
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

-- Devolve o EXECUTE que a producao ja tinha antes da migration.
GRANT EXECUTE ON FUNCTION public.is_user_locked(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text)
  TO anon, authenticated;

COMMIT;
