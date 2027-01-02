CREATE OR REPLACE FUNCTION public.tarefas_dia_sem_hora(p_em timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when (p_em at time zone 'UTC')::time = time '00:00' then (p_em at time zone 'UTC')::date
              when (p_em at time zone 'America/Sao_Paulo')::time = time '00:00' then (p_em at time zone 'America/Sao_Paulo')::date end
$function$
