CREATE OR REPLACE FUNCTION private.eu_pedi_a_conta(p_conta_pagar_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT private.pediu_a_conta(p_conta_pagar_id, auth.uid()) $function$
