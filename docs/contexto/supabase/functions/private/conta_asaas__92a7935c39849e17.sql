CREATE OR REPLACE FUNCTION private.conta_asaas(p_empresa uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT b.id FROM public.contas_bancarias b
   WHERE b.empresa_id = p_empresa AND COALESCE(b.ativo, true) AND (b.codigo_banco = '461' OR concat_ws(' ', b.banco, b.nome) ILIKE '%asaas%')
   ORDER BY b.codigo_banco = '461' DESC NULLS LAST, b.created_at LIMIT 1
$function$
