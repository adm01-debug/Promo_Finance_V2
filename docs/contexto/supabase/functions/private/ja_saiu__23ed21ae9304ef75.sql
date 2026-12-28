CREATE OR REPLACE FUNCTION private.ja_saiu(p_conta_pagar_id uuid, p_pago numeric, p_menos uuid DEFAULT NULL::uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT GREATEST(COALESCE(p_pago, 0) + COALESCE(sum(t.valor) FILTER (WHERE t.status IS DISTINCT FROM 'DONE'), 0),
                  COALESCE(sum(t.valor), 0))
    FROM public.asaas_transfers t
   WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')
     AND t.id IS DISTINCT FROM p_menos
$function$
