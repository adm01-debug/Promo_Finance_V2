CREATE OR REPLACE FUNCTION private.avisa_ausencia(p_user_id uuid, p_inicio date, p_fim date)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.avisa_alcada(
           ARRAY(SELECT p.user_id FROM public.papeis_alcada_pagamento p WHERE p.ativo AND p.user_id <> p_user_id),
           format('%s fora de %s a %s', COALESCE((SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = p_user_id), 'Quem aprova'),
                  to_char(p_inicio, 'DD/MM'), to_char(p_fim, 'DD/MM/YYYY')),
           'Nesses dias, dois substitutos podem ser chamados para assinar juntos.')
   WHERE EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = p_user_id AND p.ativo AND p.papel IN ('diretora_financeira', 'socio'))
$function$
