CREATE OR REPLACE FUNCTION private.substituto_vale(p_user_id uuid, p_conta_pagar_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM private.substitutos_da_conta(p_conta_pagar_id) x(id) WHERE x.id = p_user_id)
$function$
