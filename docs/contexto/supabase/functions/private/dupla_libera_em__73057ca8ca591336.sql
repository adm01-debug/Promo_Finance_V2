CREATE OR REPLACE FUNCTION private.dupla_libera_em(p_solicitacao_id uuid, p_valor_na_alcada numeric)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN count(DISTINCT a.user_id) >= 2 AND p_valor_na_alcada > private.parametro_pagamento('dupla_espera_acima_de')
              THEN max(a.assinado_em) + make_interval(hours => private.parametro_pagamento('dupla_espera_horas')::int) END
    FROM public.aprovacao_assinaturas a
   WHERE a.solicitacao_id = p_solicitacao_id AND a.como = 'substituto'
$function$
