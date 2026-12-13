CREATE OR REPLACE FUNCTION private.alcada_limite_analista()
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$ SELECT 5000::numeric $function$
