CREATE OR REPLACE FUNCTION public.solicitacao_aprovacao_visivel(p_solicitante_id uuid, p_entidade_id uuid, p_entidade_tipo text, p_conta_pagar_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT p_solicitante_id = auth.uid()
    OR (
      has_role(auth.uid(), 'admin'::app_role)
      AND (
        private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id) IS NULL
        OR empresa_acessivel(private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id))
      )
    )
    OR (
      has_role(auth.uid(), 'financeiro'::app_role)
      AND empresa_acessivel(private.solicitacao_aprovacao_empresa_id(p_entidade_id, p_entidade_tipo, p_conta_pagar_id))
    )
$function$
