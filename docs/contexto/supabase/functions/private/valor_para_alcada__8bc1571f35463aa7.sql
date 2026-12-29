CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT GREATEST(
    p_valor + COALESCE(sum(q.valor) FILTER (WHERE q.no_dia), 0),
    p_valor + COALESCE(sum(q.valor) FILTER (WHERE q.na_semana), 0),
    (SELECT COALESCE(sum(p.valor_solicitado), 0) FROM public.pagamento_solicitado_parcelas p
      WHERE p.supply_pedido_compra_id = (SELECT x.supply_pedido_compra_id FROM public.pagamento_solicitado_parcelas x
                                          WHERE x.conta_pagar_id = p_conta_pagar_id LIMIT 1)))
    FROM private.contas_que_somam(p_conta_pagar_id, p_dia) q
$function$
