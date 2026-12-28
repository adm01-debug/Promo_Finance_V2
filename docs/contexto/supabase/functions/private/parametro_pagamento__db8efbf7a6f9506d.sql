CREATE OR REPLACE FUNCTION private.parametro_pagamento(p_chave text)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.valor FROM public.parametros_pagamento p WHERE p.chave = p_chave ORDER BY p.id DESC LIMIT 1
$function$
