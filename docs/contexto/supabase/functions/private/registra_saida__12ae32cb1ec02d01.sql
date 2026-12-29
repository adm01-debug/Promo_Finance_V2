CREATE OR REPLACE FUNCTION private.registra_saida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_antes numeric := GREATEST(COALESCE(OLD.valor_pago, 0), CASE WHEN OLD.status = 'pago' THEN OLD.valor ELSE 0 END);
  v_depois numeric := GREATEST(COALESCE(NEW.valor_pago, 0), CASE WHEN NEW.status = 'pago' THEN NEW.valor ELSE 0 END);
BEGIN
  IF v_depois > v_antes THEN
    INSERT INTO private.saidas_registradas (conta_pagar_id, valor, data_informada, registrado_por)
    VALUES (NEW.id, v_depois - v_antes, NEW.data_pagamento, auth.uid());
  END IF;
  RETURN NULL;
END
$function$
