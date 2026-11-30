CREATE OR REPLACE FUNCTION public.cleanup_log_tables()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_start   timestamptz := now();
  v_result  jsonb := '{}'::jsonb;
  v_log_id  uuid;
  v_count   bigint;
  v_rec     RECORD;
  v_deleted bigint;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('cleanup_log_tables')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  INSERT INTO public.cron_job_logs (job_name, executed_at)
  VALUES ('daily-log-retention', v_start)
  RETURNING id INTO v_log_id;

  DELETE FROM public.audit_logs
   WHERE (
     table_name IN (
       'contas_pagar', 'contas_receber', 'transacoes_bancarias',
       'contas_bancarias', 'boletos', 'lancamentos_contabeis'
     )
     AND created_at < now() - INTERVAL '5 years'
   ) OR (
     (table_name IS NULL OR table_name NOT IN (
       'contas_pagar', 'contas_receber', 'transacoes_bancarias',
       'contas_bancarias', 'boletos', 'lancamentos_contabeis'
     ))
     AND created_at < now() - INTERVAL '180 days'
   );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('audit_logs', v_count);

  FOR v_rec IN
    SELECT tabela, coluna, dias, filtro
      FROM public.retencao_politicas
     WHERE ativo IS TRUE AND dias IS NOT NULL
     ORDER BY tabela
  LOOP
    IF to_regclass(v_rec.tabela) IS NULL THEN
      CONTINUE;
    END IF;

    BEGIN
      v_deleted := public.purge_old_rows(
        v_rec.tabela::regclass, v_rec.coluna, v_rec.dias, v_rec.filtro
      );
    EXCEPTION WHEN OTHERS THEN
      v_result := v_result || jsonb_build_object(
        'erro_' || split_part(v_rec.tabela, '.', 2), SQLERRM
      );
      CONTINUE;
    END;

    IF v_deleted > 0 THEN
      v_result := v_result || jsonb_build_object(split_part(v_rec.tabela, '.', 2), v_deleted);
    END IF;
  END LOOP;

  v_result := v_result || jsonb_build_object(
    'politicas_aplicadas', (SELECT count(*) FROM public.retencao_politicas WHERE ativo AND dias IS NOT NULL),
    'duration_ms', (EXTRACT(EPOCH FROM (now() - v_start)) * 1000)::integer,
    'success', true
  );

  UPDATE public.cron_job_logs
     SET completed_at = now(),
         duration_ms  = (v_result->>'duration_ms')::integer,
         result       = v_result,
         success      = true
   WHERE id = v_log_id;

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  UPDATE public.cron_job_logs
     SET completed_at = now(), success = false, error_message = SQLERRM
   WHERE id = v_log_id;
  RAISE;
END;
$function$
