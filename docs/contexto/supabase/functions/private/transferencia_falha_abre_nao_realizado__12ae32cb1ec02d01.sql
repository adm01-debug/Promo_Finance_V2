CREATE OR REPLACE FUNCTION private.transferencia_falha_abre_nao_realizado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_empresa uuid;
BEGIN
  IF NEW.conta_pagar_id IS NULL OR NEW.status IS DISTINCT FROM 'FAILED'
     OR OLD.status IS NOT DISTINCT FROM 'FAILED' THEN
    RETURN NEW;
  END IF;
  SELECT c.empresa_id INTO v_empresa
    FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
  IF v_empresa IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.pagamentos_nao_realizados (conta_pagar_id, empresa_id, motivo, detalhe)
  VALUES (NEW.conta_pagar_id, v_empresa, 'pix_erro',
          'Transferência PIX ' || COALESCE(NEW.asaas_id, NEW.id::text) || ' retornou FAILED')
  ON CONFLICT (conta_pagar_id) WHERE resolvido_em IS NULL DO NOTHING;
  RETURN NEW;
END
$function$
