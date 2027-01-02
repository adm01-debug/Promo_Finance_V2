CREATE OR REPLACE FUNCTION public.profiles_da_alcada()
 RETURNS TABLE(id uuid, email text, full_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT x.id, x.email, x.full_name
    FROM public.profiles x
   WHERE public.has_role(auth.uid(), 'admin')
      OR (EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento eu
                   WHERE eu.user_id = auth.uid() AND eu.ativo)
          AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                       WHERE p.user_id = x.id AND p.ativo))
   ORDER BY COALESCE(x.full_name, x.email)
$function$
