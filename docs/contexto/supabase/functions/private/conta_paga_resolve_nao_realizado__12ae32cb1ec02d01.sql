CREATE OR REPLACE FUNCTION private.conta_paga_resolve_nao_realizado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.pagamentos_nao_realizados
     SET resolvido_em = now(), resolucao = 'conta paga'
   WHERE conta_pagar_id = NEW.id AND resolvido_em IS NULL AND motivo <> 'ja_pago';
  RETURN NEW;
END
$function$
