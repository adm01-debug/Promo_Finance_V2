CREATE OR REPLACE FUNCTION public.reprocessar_evento_recebido(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.processar_evento_recebido(p_evento_id)
$function$
