CREATE OR REPLACE FUNCTION public.tarefas_sistema_da_casa()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(nullif(public.tarefas_config('aviso_parado', '{}'::jsonb)->>'sistema', ''),
    (select r.sistema from public.regras_tarefa r group by r.sistema order by count(*) desc, r.sistema limit 1),
    (select q.sistema from public.tarefa_quadros q group by q.sistema order by count(*) desc, q.sistema limit 1))
$function$
