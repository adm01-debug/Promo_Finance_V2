CREATE OR REPLACE FUNCTION public.tarefas_hora_do_fato(p_dados jsonb)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  return nullif(p_dados->>'_ocorrido_em', '')::timestamptz;
exception when others then
  return null;
end;
$function$
