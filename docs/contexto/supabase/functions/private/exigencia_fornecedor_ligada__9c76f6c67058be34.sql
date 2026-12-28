CREATE OR REPLACE FUNCTION private.exigencia_fornecedor_ligada(p_tipo text, p_categoria_id uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE((SELECT r.ligado FROM public.exigencia_fornecedor_registro r
                    WHERE r.tipo = p_tipo AND r.categoria_id IS NOT DISTINCT FROM p_categoria_id
                    ORDER BY r.id DESC LIMIT 1), false)
$function$
