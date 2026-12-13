CREATE OR REPLACE FUNCTION private.anexo_comprovante_so_servidor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.finalidade = 'comprovante_pagamento'
     AND (TG_OP = 'INSERT' OR OLD.finalidade IS DISTINCT FROM NEW.finalidade)
     AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Comprovante de pagamento só é registrado pelo envio de arquivo (upload-anexo)'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
