CREATE OR REPLACE FUNCTION private.e_conta_asaas(p_conta uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.contas_bancarias b WHERE b.id = p_conta AND (b.codigo_banco = '461' OR concat_ws(' ', b.banco, b.nome) ILIKE '%asaas%'))
$function$
