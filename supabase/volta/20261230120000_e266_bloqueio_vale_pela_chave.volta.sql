--- Desfaz 20261230120000_e266_bloqueio_vale_pela_chave.sql
-- Volta reservar_pix_fornecedor e aplica_chave_pix_singu ao comportamento
-- anterior (bloqueio so no fornecedor ligado ao Singu) e remove o predicado.
-- Reconstroi as funcoes a partir do proprio pg_get_functiondef, sem assinatura
-- escrita a mao (evita nome de parametro errado).
BEGIN;

DO $volta$
DECLARE
  v_corpo text;
  v_def   text;
BEGIN
  -- reservar_pix_fornecedor: tira o bloco do codigo chave_bloqueada_no_singu
  SELECT prosrc INTO v_corpo FROM pg_proc
   WHERE proname = 'reservar_pix_fornecedor' AND pronamespace = 'public'::regnamespace;
  IF v_corpo LIKE '%chave_bloqueada_no_singu%' THEN
    v_corpo := regexp_replace(v_corpo,
      '\s*IF v_chave\.id IS NOT NULL THEN.*?END IF;', '', 'ns');
    SELECT pg_get_functiondef(p.oid) INTO v_def FROM pg_proc p
     WHERE p.proname = 'reservar_pix_fornecedor' AND p.pronamespace = 'public'::regnamespace;
    v_def := regexp_replace(v_def, '\$[a-z_]*\$.*\$[a-z_]*\$$',
      '$b$' || v_corpo || '$b$', 'ns');
    EXECUTE v_def;
  END IF;

  -- aplica_chave_pix_singu: tira a revogacao por chave
  SELECT prosrc INTO v_corpo FROM pg_proc
   WHERE proname = 'aplica_chave_pix_singu' AND pronamespace = 'private'::regnamespace;
  IF v_corpo LIKE '%a revogacao vale pela chave%' THEN
    v_corpo := regexp_replace(v_corpo,
      '\s*-- a revogacao vale pela chave.*?END LOOP;', '', 'ns');
    SELECT pg_get_functiondef(p.oid) INTO v_def FROM pg_proc p
     WHERE p.proname = 'aplica_chave_pix_singu' AND p.pronamespace = 'private'::regnamespace;
    v_def := regexp_replace(v_def, '\$[a-z_]*\$.*\$[a-z_]*\$$',
      '$b$' || v_corpo || '$b$', 'ns');
    EXECUTE v_def;
  END IF;
END $volta$;

DROP FUNCTION IF EXISTS private.chave_bloqueada_no_singu(text, text);

COMMIT;
