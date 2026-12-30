-- Desfaz 20261231230000_pedinte_vale_so_na_conta_dele.sql: volta a versão que deixava o pedido
-- de uma conta marcar a pessoa em todas as contas.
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
$function$;

REVOKE ALL ON FUNCTION private.pediu_a_conta(uuid, uuid) FROM PUBLIC, anon, authenticated;
