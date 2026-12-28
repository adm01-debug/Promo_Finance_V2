CREATE OR REPLACE FUNCTION private.dia_do_lancamento(p timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN (p AT TIME ZONE 'UTC')::time = '00:00' THEN (p AT TIME ZONE 'UTC')::date
              ELSE (p AT TIME ZONE 'America/Sao_Paulo')::date END
$function$
