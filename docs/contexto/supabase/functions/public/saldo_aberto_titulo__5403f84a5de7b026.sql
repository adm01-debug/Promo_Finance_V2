CREATE OR REPLACE FUNCTION public.saldo_aberto_titulo(p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT CASE
    WHEN p_conta_pagar_id IS NOT NULL THEN
      COALESCE((SELECT cp.valor FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id), 0)
      - COALESCE((
          SELECT sum(m.valor) FROM public.movimentacoes m
           WHERE m.conta_pagar_id = p_conta_pagar_id
             AND m.deleted_at IS NULL
        ), 0)
    WHEN p_conta_receber_id IS NOT NULL THEN
      COALESCE((SELECT cr.valor FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id), 0)
      - COALESCE((
          SELECT sum(m.valor) FROM public.movimentacoes m
           WHERE m.conta_receber_id = p_conta_receber_id
             AND m.deleted_at IS NULL
        ), 0)
    ELSE 0
  END;
$function$
