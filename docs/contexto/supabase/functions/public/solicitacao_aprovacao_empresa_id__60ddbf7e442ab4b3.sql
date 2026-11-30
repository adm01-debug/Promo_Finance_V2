CREATE OR REPLACE FUNCTION public.solicitacao_aprovacao_empresa_id(p_entidade_id uuid, p_entidade_tipo text, p_conta_pagar_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT COALESCE(
    (SELECT cp.empresa_id FROM public.contas_pagar  cp WHERE cp.id = COALESCE(p_entidade_id, p_conta_pagar_id)),
    (SELECT cr.empresa_id FROM public.contas_receber cr WHERE cr.id = COALESCE(p_entidade_id, p_conta_pagar_id))
  );
$function$
