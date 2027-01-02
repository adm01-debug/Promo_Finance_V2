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
     AND NOT EXISTS (
       SELECT 1 FROM private.singu_chaves_pix v
        WHERE v.singu_empresa_id = b.singu_empresa_id
          AND v.bloqueada_em IS NULL AND v.validada_em > b.bloqueada_em
          AND private.chave_pix_comparavel(v.chave_pix, v.tipo_chave)
              = private.chave_pix_comparavel(b.chave_pix, b.tipo_chave))
   ORDER BY b.bloqueada_em DESC
   LIMIT 1
$function$
