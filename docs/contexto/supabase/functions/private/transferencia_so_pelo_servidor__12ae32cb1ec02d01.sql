CREATE OR REPLACE FUNCTION private.transferencia_so_pelo_servidor()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_de_conta boolean := false;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_de_conta := OLD.conta_pagar_id IS NOT NULL; END IF;
  IF TG_OP <> 'DELETE' THEN v_de_conta := v_de_conta OR NEW.conta_pagar_id IS NOT NULL; END IF;
  IF v_de_conta AND current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Transferência de pagamento só é gravada pelo servidor' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$function$
