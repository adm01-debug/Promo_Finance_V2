CREATE OR REPLACE FUNCTION private.alerta_empresa_da_conta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  NEW.empresa_id := COALESCE(NEW.empresa_id, private.empresa_da_entidade_financeira(NEW.entidade_tipo, NEW.entidade_id::text::uuid));
  RETURN NEW;
END
$function$
