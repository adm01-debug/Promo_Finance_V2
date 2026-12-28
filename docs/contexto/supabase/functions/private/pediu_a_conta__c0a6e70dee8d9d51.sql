CREATE OR REPLACE FUNCTION private.pediu_a_conta(p_conta_pagar_id uuid, p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_user_id IS NOT NULL
     AND (EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND c.user_id = p_user_id)
       OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao s
                   WHERE s.conta_pagar_id = p_conta_pagar_id AND p_user_id IN (s.user_id, s.solicitado_por)))
$function$
