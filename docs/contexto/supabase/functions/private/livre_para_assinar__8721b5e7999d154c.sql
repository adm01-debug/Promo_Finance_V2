CREATE OR REPLACE FUNCTION private.livre_para_assinar(p_user_id uuid, p_conta_pagar_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.contas_pagar c JOIN public.user_empresas e ON e.empresa_id = c.empresa_id
                  WHERE c.id = p_conta_pagar_id AND e.user_id = p_user_id AND e.ativo)
     AND EXISTS (SELECT 1 FROM public.user_roles r
                  WHERE r.user_id = p_user_id AND r.is_active AND r.role IN ('admin', 'financeiro')
                    AND (r.expires_at IS NULL OR r.expires_at > now()))
     AND private.ausencia_de(p_user_id) IS NULL
     AND NOT private.pediu_a_conta(p_conta_pagar_id, p_user_id)
$function$
