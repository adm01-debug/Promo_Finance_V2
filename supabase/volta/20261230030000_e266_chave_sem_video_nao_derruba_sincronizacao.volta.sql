-- Volta de 20261230030000_e266_chave_sem_video_nao_derruba_sincronizacao.
-- Devolve private.aplica_chave_pix_singu a definicao da main (guarda so pelo
-- titular) e remove a funcao auxiliar do video. Para se o auxiliar ainda tiver
-- dependencia: nada e removido a forca.
BEGIN;

DO $bloco$
DECLARE
  v_def text;
  v_novo text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'private' AND p.proname = 'aplica_chave_pix_singu'
     AND pg_get_function_identity_arguments(p.oid) = 'p_singu_empresa_id uuid';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'private.aplica_chave_pix_singu(uuid) nao existe - nada a desfazer';
  END IF;
  IF v_def NOT LIKE '%chave_pix_singu_vinculavel(k.titular_documento%' THEN
    RAISE EXCEPTION 'aplica_chave_pix_singu nao esta com a guarda de 20261230030000 - nada a desfazer';
  END IF;
  v_novo := replace(v_def,
    'NOT private.chave_pix_singu_vinculavel(k.titular_documento, k.video_validacao_ref, k.validada_por, k.validada_em) THEN',
    'NOT private.titular_documento_valido(k.titular_documento) THEN');
  v_novo := replace(v_novo,
    'RAISE WARNING ''Chave PIX % do Singu incompleta (titular/video/validacao) para o fornecedor %: ficou de fora do vinculo''',
    'RAISE WARNING ''Chave PIX % do Singu sem titular valido (fornecedor %): ficou de fora do vinculo''');
  IF v_novo = v_def THEN
    RAISE EXCEPTION 'substituicao nao aplicou nada - abortando';
  END IF;
  EXECUTE v_novo;
END
$bloco$;

DO $bloco$
DECLARE
  v_dep integer;
BEGIN
  SELECT count(*) INTO v_dep
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname IN ('public', 'private')
     AND p.proname <> 'chave_pix_singu_vinculavel'
     AND strpos(coalesce(p.prosrc, ''), 'chave_pix_singu_vinculavel') > 0;
  IF v_dep > 0 THEN
    RAISE EXCEPTION 'chave_pix_singu_vinculavel ainda e usada por % funcao(oes) - nao removo', v_dep;
  END IF;
  DROP FUNCTION IF EXISTS private.chave_pix_singu_vinculavel(text, text, uuid, timestamptz);
END
$bloco$;

COMMIT;
