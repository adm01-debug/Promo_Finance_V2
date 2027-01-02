CREATE OR REPLACE FUNCTION public.tarefas_hora_da_retirada(p_em timestamp with time zone)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when d.dia is null then p_em
              else greatest(d.dia::timestamp at time zone 'America/Sao_Paulo',
                            least(now(), ((d.dia + 1)::timestamp at time zone 'America/Sao_Paulo') - interval '1 microsecond')) end
    from (select public.tarefas_dia_sem_hora(p_em) as dia) d
$function$
