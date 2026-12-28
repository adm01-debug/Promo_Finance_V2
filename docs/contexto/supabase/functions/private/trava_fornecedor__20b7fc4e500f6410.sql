CREATE OR REPLACE FUNCTION private.trava_fornecedor(p_fornecedor_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.trava_chaves(private.chaves_do_recebedor(p_fornecedor_id, NULL, NULL, NULL))
$function$
