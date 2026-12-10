-- Painel de isolamento multi-empresa: expõe para admin os achados dos gates
-- 25 (policy com has_role sem vínculo de empresa), 29 (RPC SECURITY DEFINER
-- que lê tabela de empresa sem filtrar empresa) e 31 (tabela com RLS por
-- empresa_id sem índice liderado por empresa_id).
--
-- As três `gate_*` só têm EXECUTE para service_role, logo o front não as
-- alcança (42501). Esta função é um wrapper fino: exige `admin` no corpo,
-- não aceita parâmetro e só devolve metadados de catálogo (nomes de
-- tabela/policy/função), nunca dado de empresa.
-- Aplicada em produção via supabase_db_query antes do commit.
CREATE OR REPLACE FUNCTION public.get_isolamento_tenant_findings()
RETURNS TABLE(gate text, objeto text, detalhe text, extra text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.get_isolamento_tenant_findings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_isolamento_tenant_findings() TO authenticated;
