CREATE OR REPLACE FUNCTION private.substitutos_da_conta(p_conta_pagar_id uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH livres AS (
    SELECT p.user_id, bool_or(p.papel = 'substituto_diretora') AS principal
      FROM public.papeis_alcada_pagamento p
     WHERE p.ativo AND p.papel IN ('substituto_diretora', 'substituto_reserva')
       AND private.livre_para_assinar(p.user_id, p_conta_pagar_id)
     GROUP BY p.user_id
  ), dupla AS (
    SELECT l.user_id FROM livres l
     WHERE l.principal
        OR ((SELECT count(*) FROM livres x WHERE x.principal) < 2
            AND NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento t
                             WHERE t.ativo AND t.papel IN ('diretora_financeira', 'socio')
                               AND private.livre_para_assinar(t.user_id, p_conta_pagar_id)))
  )
  SELECT d.user_id FROM dupla d
   WHERE private.titulares_fora(p_conta_pagar_id) IS NOT NULL AND (SELECT count(*) FROM dupla) >= 2
$function$
