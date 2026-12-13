CREATE OR REPLACE FUNCTION private.evento_inbox_ao_receber()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.processar_evento_recebido(NEW.evento_id);
  RETURN NULL;
END
$function$
