CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga()
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ SELECT true $function$
