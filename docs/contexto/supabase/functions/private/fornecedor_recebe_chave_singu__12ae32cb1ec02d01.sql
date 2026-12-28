CREATE OR REPLACE FUNCTION private.fornecedor_recebe_chave_singu()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.aplica_chave_pix_singu(NEW.singu_empresa_id);
  RETURN NULL;
END
$function$
