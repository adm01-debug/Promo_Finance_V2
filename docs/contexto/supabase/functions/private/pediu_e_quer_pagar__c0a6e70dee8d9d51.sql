CREATE OR REPLACE FUNCTION private.pediu_e_quer_pagar(p_conta_pagar_id uuid, p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT private.quem_pede_nao_paga() AND private.pediu_a_conta(p_conta_pagar_id, p_user_id)
$function$
