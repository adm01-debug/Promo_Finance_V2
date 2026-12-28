CREATE OR REPLACE FUNCTION public.pessoas_da_alcada()
 RETURNS TABLE(user_id uuid, nome text, papeis text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.user_id, COALESCE(max(x.full_name), max(x.email)), array_agg(DISTINCT p.papel)
    FROM public.papeis_alcada_pagamento p LEFT JOIN public.profiles x ON x.id = p.user_id
   WHERE p.ativo AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento eu WHERE eu.user_id = auth.uid() AND eu.ativo)
   GROUP BY p.user_id
$function$
