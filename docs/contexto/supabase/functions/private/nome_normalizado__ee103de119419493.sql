CREATE OR REPLACE FUNCTION private.nome_normalizado(p_nome text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT NULLIF(replace(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(normalize(lower(COALESCE(p_nome, '')), NFKD), '[\u0300-\u036f]', '', 'g'),
      '[^a-z0-9]+', ' ', 'g')),
    '( (ltda|limitada|me|epp|eireli|mei|sa|s a|cia))+$', ''), ' ', ''), '')
$function$
