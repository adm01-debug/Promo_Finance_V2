CREATE OR REPLACE FUNCTION private.movimentacao_de_transferencia_protegida()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role') AND OLD.transferencia_id IS NOT NULL THEN
    RAISE EXCEPTION 'Lançamento de transferência não muda nem se exclui: peça o cancelamento da transferência' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END
$function$
