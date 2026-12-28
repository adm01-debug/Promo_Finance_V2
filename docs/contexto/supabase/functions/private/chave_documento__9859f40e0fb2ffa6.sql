CREATE OR REPLACE FUNCTION private.chave_documento(p_documento text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN d ~ '^[0-9]{12,13}$' THEN 'doc:' || lpad(d, 14, '0')
              WHEN d ~ '^[0-9]{9,10}$' THEN 'doc:' || lpad(d, 11, '0')
              WHEN length(d) IN (11, 14) THEN 'doc:' || d END
    FROM (SELECT private.documento_normalizado(p_documento)) x(d)
$function$
