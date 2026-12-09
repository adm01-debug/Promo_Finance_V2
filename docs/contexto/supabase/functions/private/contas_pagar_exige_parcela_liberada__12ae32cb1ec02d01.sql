CREATE OR REPLACE FUNCTION private.contas_pagar_exige_parcela_liberada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_gatilho text;
BEGIN
  IF NOT (
       (NEW.status IN ('pago', 'parcial') AND OLD.status IS DISTINCT FROM NEW.status)
    OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0)
  ) THEN
    RETURN NEW;
  END IF;
  SELECT p.gatilho INTO v_gatilho
    FROM public.pagamento_solicitado_parcelas p
   WHERE p.conta_pagar_id = NEW.id AND p.liberacao_status <> 'liberada';
  IF FOUND THEN
    RAISE EXCEPTION 'Parcela aguardando o gatilho "%": ainda não pode ser paga', v_gatilho
      USING ERRCODE = '42501',
            HINT = 'Saldo do fabricado só após a triagem aprovada; liso após o recebimento conferido; gravação externa após a coleta liberada.';
  END IF;
  RETURN NEW;
END
$function$
