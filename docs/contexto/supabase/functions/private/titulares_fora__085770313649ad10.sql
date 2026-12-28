CREATE OR REPLACE FUNCTION private.titulares_fora(p_conta_pagar_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH t AS (
    SELECT p.user_id, bool_or(p.papel = 'diretora_financeira') AS diretora, private.ausencia_de(p.user_id) AS fora,
           private.pediu_a_conta(p_conta_pagar_id, p.user_id) AS pediu
      FROM public.papeis_alcada_pagamento p
     WHERE p.ativo AND p.papel IN ('diretora_financeira', 'socio')
     GROUP BY p.user_id
  )
  SELECT CASE WHEN (bool_or(t.diretora) AND bool_and(NOT t.diretora OR t.fora IS NOT NULL))
                OR (bool_and(t.fora IS NOT NULL OR t.pediu) AND bool_or(t.fora IS NOT NULL))
              THEN jsonb_agg(t.fora ORDER BY t.fora ->> 'nome') FILTER (WHERE t.fora IS NOT NULL) END
    FROM t
$function$
