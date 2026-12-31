CREATE OR REPLACE FUNCTION private.pagamento_dentro_do_devido()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_antes numeric;
  v_depois numeric;
BEGIN
  IF TG_TABLE_NAME = 'asaas_transfers' THEN
    IF NEW.conta_pagar_id IS NOT NULL AND COALESCE(NEW.status, '') NOT IN ('FAILED', 'CANCELLED') THEN
      SELECT private.ja_saiu(c.id, c.valor_pago, NEW.id) INTO v_antes FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
      PERFORM private.confere_devido_da_compra(NEW.conta_pagar_id, COALESCE(v_antes, 0) + NEW.valor);
    END IF;
    RETURN NEW;
  END IF;
  v_antes := GREATEST(COALESCE(OLD.valor_pago, 0), CASE WHEN OLD.status = 'pago' THEN OLD.valor ELSE 0 END);
  v_depois := GREATEST(COALESCE(NEW.valor_pago, 0), CASE WHEN NEW.status = 'pago' THEN NEW.valor ELSE 0 END);
  -- Com PIX a caminho, registrar à mão contaria o mesmo dinheiro duas vezes quando o banco confirmasse.
  IF v_depois > v_antes AND auth.uid() IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.asaas_transfers t WHERE t.conta_pagar_id = NEW.id AND COALESCE(t.status, '') NOT IN ('DONE', 'FAILED', 'CANCELLED')) THEN
    RAISE EXCEPTION 'Há um PIX a caminho para esta conta. Espere a confirmação do banco: ele entra sozinho no caixa' USING ERRCODE = '42501';
  END IF;
  -- O PIX que o banco confirmou só registra o que aconteceu.
  IF v_depois > v_antes AND COALESCE(current_setting('app.pix_confirmado', true), '') <> NEW.id::text THEN
    PERFORM private.confere_devido_da_compra(NEW.id, private.ja_saiu(NEW.id, v_depois));
  END IF;
  RETURN NEW;
END
$function$
