CREATE OR REPLACE FUNCTION private.chave_bloqueada_no_singu(p_chave text, p_tipo text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(NULLIF(btrim(b.motivo_bloqueio), ''), 'Bloqueada no Singu')
    FROM private.singu_chaves_pix b
   WHERE b.bloqueada_em IS NOT NULL
     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave)
         = private.chave_pix_comparavel(p_chave, p_tipo)
   ORDER BY b.bloqueada_em DESC
   LIMIT 1
$function$
