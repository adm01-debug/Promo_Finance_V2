CREATE OR REPLACE FUNCTION private.refaz_encerramento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid;
BEGIN
  SELECT p.supply_pedido_compra_id INTO v_oc
    FROM public.pagamento_solicitado_parcelas p
    JOIN public.compras_encerradas x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id AND x.aplicada_em IS NOT NULL
   WHERE p.conta_pagar_id = CASE TG_TABLE_NAME WHEN 'asaas_transfers' THEN (to_jsonb(NEW) ->> 'conta_pagar_id')::uuid ELSE NEW.id END;
  IF FOUND THEN
    PERFORM private.aplica_encerramento(v_oc);
  END IF;
  RETURN NULL;
END
$function$
