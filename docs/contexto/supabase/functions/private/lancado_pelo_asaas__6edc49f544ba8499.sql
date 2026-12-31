CREATE OR REPLACE FUNCTION private.lancado_pelo_asaas(p_ref text, p_estorno_de uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(p_ref ~ '^(pix|cobranca|cobranca_tarifa):', false)
      OR EXISTS (SELECT 1 FROM public.movimentacoes o WHERE o.id = p_estorno_de AND o.ref_origem ~ '^(pix|cobranca):')
$function$
