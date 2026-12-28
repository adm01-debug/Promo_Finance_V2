CREATE OR REPLACE FUNCTION private.categoria_dispensada(p_categoria_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_categoria_id IS NOT NULL AND private.exigencia_fornecedor_ligada('isencao', p_categoria_id)
$function$
