CREATE OR REPLACE FUNCTION private.quantidade_da_compra(p_oc uuid, p_compra jsonb DEFAULT NULL::jsonb)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE((
    -- Vale o pedido que criou as parcelas: o valor a pagar é o dele.
    SELECT NULLIF(private.numero_ou_zero(i.dados #>> '{compra,quantidade_total}'), 0)
      FROM public.pagamento_solicitado_parcelas p JOIN public.evento_inbox i ON i.evento_id = p.evento_id
     WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela LIMIT 1),
    -- Ele não informou: vale a maior quantidade que o Supply já disse, em qualquer ordem de chegada.
    -- Assim nenhum reenvio baixa o que ainda falta receber.
    GREATEST(private.numero_ou_zero(p_compra ->> 'quantidade_total'), (
    SELECT max(private.numero_ou_zero(i.dados #>> '{compra,quantidade_total}')) FROM public.evento_inbox i
     WHERE i.tipo = 'pagamento.solicitado' AND private.oc_do_evento(i.ids, i.dados) = p_oc
       AND i.origem IN ('supply', 'promo_supply')
       -- Pedido recusado também fica na caixa de entrada; esse não vale.
       AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros e WHERE e.evento_id = i.evento_id AND e.resolvido_em IS NULL))))
$function$
