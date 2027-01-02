CREATE OR REPLACE FUNCTION public.eventos_republicar_sem_destino(p_tipo text DEFAULT NULL::text, p_limite integer DEFAULT 500)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.eventos_republicar(p_tipo, p_limite, null) $function$
