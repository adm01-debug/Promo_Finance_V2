CREATE OR REPLACE FUNCTION public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text, p_versao integer DEFAULT 1)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.eventos_publicar_em(p_tipo, p_origem, p_dados, p_ids, p_chave_unica, p_versao, null, false)
$function$
