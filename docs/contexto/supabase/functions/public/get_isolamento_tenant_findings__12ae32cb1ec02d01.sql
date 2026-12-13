CREATE OR REPLACE FUNCTION public.get_isolamento_tenant_findings()
 RETURNS TABLE(gate text, objeto text, detalhe text, extra text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT 'policy_sem_empresa'::text, g.tabela, g.policy_name, (g.cmd || ' · ' || g.vinculo)::text
    FROM public.gate_25_policies_sem_tenant() g
    UNION ALL
    SELECT 'rpc_sem_escopo'::text, g.funcao, g.tabelas, NULL::text
    FROM public.gate_29_rpc_sem_escopo_empresa() g
    UNION ALL
    SELECT 'tabela_sem_indice'::text, g.tabela, g.motivo, NULL::text
    FROM public.gate_31_tenant_sem_indice() g;
END;
$function$
