CREATE OR REPLACE FUNCTION private.confere_devido_da_compra(p_conta_pagar_id uuid, p_total_da_conta numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid;
  v_devido numeric;
  v_outras numeric;
BEGIN
  -- Vale na hora de pagar, mesmo que o aviso da ocorrência tenha chegado com erro e a parcela ainda conste como liberada.
  IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
              WHERE p.conta_pagar_id = p_conta_pagar_id AND p.liberacao_status = 'liberada'
                AND private.saldo_retido(p.supply_pedido_compra_id, p.gatilho) LIKE 'ocorrencia%') THEN
    RAISE EXCEPTION 'Há uma ocorrência sem solução nesta compra: o pagamento espera Compras resolver' USING ERRCODE = '42501';
  END IF;
  SELECT x.supply_pedido_compra_id, x.valor_a_pagar INTO v_oc, v_devido
    FROM public.pagamento_solicitado_parcelas p
    JOIN public.compras_ajustes x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id
   WHERE p.conta_pagar_id = p_conta_pagar_id
     FOR UPDATE OF x;   -- duas parcelas da mesma compra não pagam ao mesmo tempo
  IF NOT FOUND THEN
    RETURN;
  END IF;
  SELECT COALESCE(sum(COALESCE(p.credito_abatido, 0) + CASE WHEN c.id = p_conta_pagar_id THEN 0
           ELSE private.ja_saiu(c.id, GREATEST(COALESCE(c.valor_pago, 0), CASE WHEN c.status = 'pago' THEN c.valor ELSE 0 END)) END), 0)
    INTO v_outras
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = v_oc;
  IF v_outras + p_total_da_conta > v_devido + 0.01 THEN
    RAISE EXCEPTION 'Este pagamento passa do devido: a compra fechou com menos peças ou com desconto. Nesta conta ainda cabem R$ %',
      translate(to_char(GREATEST(v_devido - v_outras, 0), 'FM999,999,999,990.00'), ',.', '.,') USING ERRCODE = '42501';
  END IF;
END
$function$
