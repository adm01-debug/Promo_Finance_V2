CREATE OR REPLACE FUNCTION private.normalizar_chave_pix(p_chave text, p_tipo text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE
    WHEN p_chave IS NULL THEN NULL
    WHEN upper(p_tipo) IN ('CPF', 'CNPJ', 'PHONE') THEN regexp_replace(p_chave, '[^0-9]', '', 'g')
    ELSE lower(btrim(p_chave))
  END
$function$
