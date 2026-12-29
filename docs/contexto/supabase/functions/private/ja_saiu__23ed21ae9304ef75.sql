CREATE OR REPLACE FUNCTION private.ja_saiu(p_conta_pagar_id uuid, p_pago numeric, p_menos uuid DEFAULT NULL::uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(p_pago, 0) + COALESCE(sum(t.valor), 0)
    FROM public.asaas_transfers t
   WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')
     AND t.id IS DISTINCT FROM p_menos
     AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'pix:' || t.id AND m.deleted_at IS NULL)
$function$
