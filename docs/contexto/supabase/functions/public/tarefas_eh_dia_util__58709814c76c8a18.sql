CREATE OR REPLACE FUNCTION public.tarefas_eh_dia_util(p_data date)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return public.tarefas_dia_util(p_data, public.tarefas_feriados_do_espelho());
end;
$function$
