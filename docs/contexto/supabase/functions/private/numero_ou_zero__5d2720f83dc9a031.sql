CREATE OR REPLACE FUNCTION private.numero_ou_zero(p text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN p ~ '^[0-9]+([.][0-9]+)?$' THEN p::numeric WHEN p IS NOT NULL THEN 0 END
$function$
