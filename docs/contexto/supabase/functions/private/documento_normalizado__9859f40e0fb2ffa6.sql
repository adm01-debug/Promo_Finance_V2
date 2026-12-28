CREATE OR REPLACE FUNCTION private.documento_normalizado(p_documento text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT NULLIF(regexp_replace(upper(COALESCE(p_documento, '')), '[^0-9A-Z]', '', 'g'), '')
$function$
