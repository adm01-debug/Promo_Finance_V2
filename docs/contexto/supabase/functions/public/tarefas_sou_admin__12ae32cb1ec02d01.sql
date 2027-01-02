CREATE OR REPLACE FUNCTION public.tarefas_sou_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.acesso_tem_papel('admin', 'tarefa')   -- já aceita o curinga `*`
$function$
