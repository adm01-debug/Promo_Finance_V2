CREATE OR REPLACE FUNCTION private.fornecedor_guarda_chaves()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  DELETE FROM private.fornecedor_chaves c WHERE c.fornecedor_id = NEW.id;
  INSERT INTO private.fornecedor_chaves (chave, fornecedor_id)
  SELECT k, NEW.id FROM private.chaves_do_cadastro(NEW) k;
  RETURN NULL;
END
$function$
