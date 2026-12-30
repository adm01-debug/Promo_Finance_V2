CREATE OR REPLACE FUNCTION private.chave_pix_singu_vinculavel(p_titular_documento text, p_video_validacao_ref text, p_validada_por uuid, p_validada_em timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT private.titular_documento_valido(p_titular_documento)
     AND length(btrim(coalesce(p_video_validacao_ref, ''))) > 0
     AND p_validada_por IS NOT NULL
     AND p_validada_em IS NOT NULL;
$function$
