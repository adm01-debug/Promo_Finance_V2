CREATE OR REPLACE FUNCTION private.titular_documento_valido(p text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT p IS NOT NULL AND p ~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$';
$function$
