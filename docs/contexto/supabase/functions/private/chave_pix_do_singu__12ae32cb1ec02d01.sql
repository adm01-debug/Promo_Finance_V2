CREATE OR REPLACE FUNCTION private.chave_pix_do_singu()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.singu_chave_pix_id IS NULL
     AND EXISTS (SELECT 1 FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id AND f.singu_empresa_id IS NOT NULL) THEN
    RAISE EXCEPTION 'A chave PIX deste fornecedor é cadastrada e validada no Singu' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
