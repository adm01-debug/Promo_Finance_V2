-- E266 (ressalva do Comex na #1497): chave do Singu com titular valido mas SEM
-- video_validacao_ref ainda derrubava o lote inteiro.
--
-- Causa: a guarda de 20261229230000 so testa private.titular_documento_valido.
-- Quando o Singu manda a chave com titular e sem video, o INSERT passa por essa
-- guarda e estoura o CHECK fornecedor_chaves_pix_validacao_completa (23514),
-- que exige video + validada_por + validada_em para status 'validada'. O lote
-- todo aborta e nem a revogacao das chaves antigas fica gravada.
--
-- Correcao: a guarda passa a ser "o que o CHECK exige", numa funcao so
-- (private.chave_pix_singu_vinculavel). Sem titular OU sem video: a chave fica
-- de fora do vinculo, o caso vai para aviso nomeando o fornecedor, e as outras
-- chaves do lote seguem. Nada e apagado e nada muda de status.
--
-- Volta: supabase/volta/20261230030000_e266_chave_sem_video_nao_derruba_sincronizacao.volta.sql
CREATE OR REPLACE FUNCTION private.chave_pix_singu_vinculavel(
  p_titular_documento text,
  p_video_validacao_ref text,
  p_validada_por uuid,
  p_validada_em timestamptz)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT private.titular_documento_valido(p_titular_documento)
     AND length(btrim(coalesce(p_video_validacao_ref, ''))) > 0
     AND p_validada_por IS NOT NULL
     AND p_validada_em IS NOT NULL;
$fn$;

COMMENT ON FUNCTION private.chave_pix_singu_vinculavel(text, text, uuid, timestamptz) IS
  'E266: espelha o CHECK fornecedor_chaves_pix_validacao_completa. Usado para pular chave do Singu incompleta sem derrubar a sincronizacao.';

GRANT EXECUTE ON FUNCTION private.chave_pix_singu_vinculavel(text, text, uuid, timestamptz) TO postgres, supabase_admin, service_role;
REVOKE ALL ON FUNCTION private.chave_pix_singu_vinculavel(text, text, uuid, timestamptz) FROM PUBLIC, anon, authenticated;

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
    RAISE EXCEPTION 'private.aplica_chave_pix_singu(uuid) nao existe - base divergente, abortando';
  END IF;
  -- Reaplicar a migration nao pode falhar: se a guarda nova ja esta no lugar,
  -- a migration ja foi aplicada e este bloco vira no-op.
  IF v_def LIKE '%chave_pix_singu_vinculavel(k.titular_documento%' THEN
    RETURN;
  END IF;
  IF v_def NOT LIKE '%titular_documento_valido(k.titular_documento)%' THEN
    RAISE EXCEPTION 'guarda esperada do E266 nao encontrada em aplica_chave_pix_singu - abortando para nao sobrescrever';
  END IF;
  v_novo := replace(v_def,
    'NOT private.titular_documento_valido(k.titular_documento) THEN',
    'NOT private.chave_pix_singu_vinculavel(k.titular_documento, k.video_validacao_ref, k.validada_por, k.validada_em) THEN');
  v_novo := replace(v_novo,
    'RAISE WARNING ''Chave PIX % do Singu sem titular valido (fornecedor %): ficou de fora do vinculo''',
    'RAISE WARNING ''Chave PIX % do Singu incompleta (titular/video/validacao) para o fornecedor %: ficou de fora do vinculo''');
  IF v_novo = v_def THEN
    RAISE EXCEPTION 'substituicao nao aplicou nada - abortando';
  END IF;
  EXECUTE v_novo;
END
$bloco$;