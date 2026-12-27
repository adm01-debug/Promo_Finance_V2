CREATE OR REPLACE FUNCTION private.pagamento_fornecedor_aprovado(p_conta_pagar_id uuid, p_valor numeric)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT private.pagamento_na_alcada(p_conta_pagar_id, p_valor, NULL)
$function$
