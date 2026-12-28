CREATE OR REPLACE FUNCTION private.recebedor_digitado(p_nome text, p_documento text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT COALESCE(private.nome_normalizado(p_nome), '') || '|'
      || COALESCE(private.documento_normalizado(p_documento), '')
$function$
