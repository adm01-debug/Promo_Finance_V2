CREATE OR REPLACE FUNCTION private.tenta_de_novo_no_caixa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'contas_pagar' THEN
    UPDATE public.asaas_transfers t SET status = t.status WHERE t.conta_pagar_id = NEW.id AND t.status = 'DONE'
       AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'pix:' || t.id AND m.deleted_at IS NULL);
  ELSE
    UPDATE public.asaas_payments p SET status = p.status WHERE p.conta_receber_id = NEW.id AND p.status = 'RECEIVED'
       AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'cobranca:' || p.id AND m.deleted_at IS NULL);
  END IF;
  RETURN NULL;
END
$function$
