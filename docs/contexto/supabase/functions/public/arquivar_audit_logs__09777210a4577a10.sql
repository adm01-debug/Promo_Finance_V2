CREATE OR REPLACE FUNCTION public.arquivar_audit_logs(p_nao_financeiro_dias integer DEFAULT 180, p_financeiro_anos integer DEFAULT 5)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_arquivados bigint := 0;
  v_lote       bigint := 0;
BEGIN
  LOOP
    INSERT INTO public.audit_logs_arquivo
      SELECT a.*, now()
        FROM public.audit_logs a
       WHERE public.audit_log_venceu_janela(
               a.created_at, a.table_name, p_nao_financeiro_dias, p_financeiro_anos)
       ORDER BY a.created_at
       LIMIT 5000
    ON CONFLICT (id) DO NOTHING;

    -- Remove apenas o que comprovadamente está copiado (inclui linha que já
    -- tinha sido arquivada numa execução anterior).
    DELETE FROM public.audit_logs a
     USING public.audit_logs_arquivo q
     WHERE q.id = a.id
       AND public.audit_log_venceu_janela(
             a.created_at, a.table_name, p_nao_financeiro_dias, p_financeiro_anos);

    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_arquivados := v_arquivados + v_lote;
    EXIT WHEN v_lote = 0;
  END LOOP;

  RETURN v_arquivados;
END;
$function$
