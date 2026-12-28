CREATE OR REPLACE FUNCTION private.troca_para_dispensada(p_de uuid, p_para uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_para IS DISTINCT FROM p_de
     AND ((private.categoria_dispensada(p_para) AND NOT private.categoria_dispensada(p_de))
          OR (private.categoria_sem_aprovacao(p_para) AND NOT private.categoria_sem_aprovacao(p_de)))
$function$
