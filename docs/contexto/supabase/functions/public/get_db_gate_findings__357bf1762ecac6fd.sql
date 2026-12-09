CREATE OR REPLACE FUNCTION public.get_db_gate_findings(p_gate text)
 RETURNS TABLE(gate text, objeto text, detalhe text, extra text, motivo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  CASE p_gate
    WHEN '25' THEN
      RETURN QUERY SELECT '25'::text, g.tabela, g.policy_name, (g.cmd || ' · ' || g.vinculo)::text, NULL::text FROM public.gate_25_policies_sem_tenant() g;
    WHEN '27' THEN
      RETURN QUERY SELECT '27'::text, g.funcao, g.argumentos, NULL::text, g.motivo FROM public.gate_27_secdef_sem_search_path() g;
    WHEN '29' THEN
      RETURN QUERY SELECT '29'::text, g.funcao, g.tabelas, NULL::text, NULL::text FROM public.gate_29_rpc_sem_escopo_empresa() g;
    WHEN '30' THEN
      RETURN QUERY SELECT '30'::text, g.objeto, g.tipo, NULL::text, g.motivo FROM public.gate_30_views_inseguras() g;
    WHEN '31' THEN
      RETURN QUERY SELECT '31'::text, g.tabela, NULL::text, NULL::text, g.motivo FROM public.gate_31_tenant_sem_indice() g;
    WHEN '32' THEN
      RETURN QUERY SELECT '32'::text, g.objeto, g.coluna, NULL::text, g.motivo FROM public.gate_32_pii_sem_mascara() g;
    WHEN '33' THEN
      RETURN QUERY SELECT '33'::text, g.tabela, g.indice_redundante, g.indice_equivalente, g.motivo FROM public.gate_33_indices_redundantes() g;
    WHEN '34' THEN
      RETURN QUERY SELECT '34'::text, g.tabela, g.indice, (g.dias_observados || ' dias observados · ' || g.tamanho_kb || ' KB')::text, NULL::text FROM public.gate_34_indices_nao_utilizados() g;
    WHEN '35' THEN
      RETURN QUERY SELECT '35'::text, g.tabela, g.coluna_temporal, g.tamanho, NULL::text FROM public.gate_35_tabelas_sem_retencao() g;
    ELSE
      RAISE EXCEPTION 'Gate desconhecido: %', p_gate USING ERRCODE = '22023';
  END CASE;
END;
$function$
