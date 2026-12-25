CREATE OR REPLACE FUNCTION public.audit_log_venceu_janela(p_created_at timestamp with time zone, p_table_name text, p_nao_financeiro_dias integer, p_financeiro_anos integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT p_created_at < CASE
    WHEN p_table_name = ANY (ARRAY[
      'contas_pagar', 'contas_receber', 'transacoes_bancarias',
      'contas_bancarias', 'boletos', 'lancamentos_contabeis'
    ])
    THEN now() - make_interval(days => p_financeiro_anos * 365)
    ELSE now() - make_interval(days => p_nao_financeiro_dias)
  END;
$function$
