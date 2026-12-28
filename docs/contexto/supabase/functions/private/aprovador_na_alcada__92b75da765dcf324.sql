CREATE OR REPLACE FUNCTION private.aprovador_na_alcada(p_user_id uuid, p_valor numeric)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT p_user_id IS NOT NULL
     AND p_valor IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.papeis_alcada_pagamento p
        WHERE p.user_id = p_user_id
          AND p.ativo
          AND (
                p.papel IN ('diretora_financeira', 'socio')
             OR (p.papel = 'analista_financeiro' AND p_valor <= private.alcada_limite_analista())
          )
     )
$function$
