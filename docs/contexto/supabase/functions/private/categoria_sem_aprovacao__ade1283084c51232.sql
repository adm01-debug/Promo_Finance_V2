CREATE OR REPLACE FUNCTION private.categoria_sem_aprovacao(p_categoria_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.categoria_dispensada(p_categoria_id)
     AND private.exigencia_fornecedor_ligada('sem_aprovacao', p_categoria_id)
$function$
