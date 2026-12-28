CREATE OR REPLACE FUNCTION private.chave_pix_comparavel(p_chave text, p_tipo text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT upper(p_tipo) || ':' || CASE
    WHEN upper(p_tipo) IN ('CPF', 'CNPJ') THEN private.documento_normalizado(p_chave)
    WHEN upper(p_tipo) = 'PHONE' THEN regexp_replace(regexp_replace(p_chave, '[^0-9]', '', 'g'), '^55([0-9]{10,11})$', '\1')
    ELSE lower(btrim(p_chave)) END
$function$
