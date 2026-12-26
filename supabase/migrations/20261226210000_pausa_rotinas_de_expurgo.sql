-- Pausa as rotinas de expurgo: a regra é guardar tudo, sempre auditável.
-- Nada é apagado, agendamento nenhum é removido e nenhuma tabela muda. Pode rodar mais de uma vez.
--
-- Para religar (só com ordem do dono):
--   SELECT cron.alter_job(jobid, active := true) FROM cron.job
--    WHERE jobname IN ('cleanup-rpc-obs-metrics-daily', 'pgss-baseline-cleanup');
--
-- Rotinas que continuam rodando e só deixam de apagar. Para religar, recriar a função
-- com o trecho retirado abaixo:
--   cleanup_log_tables: o expurgo das demais tabelas de retencao_politicas (o arquivamento continua)
--   cleanup_old_login_attempts: DELETE FROM blocked_ips WHERE is_permanent = false AND expires_at < now() - interval '1 day';
--   capture_index_usage_snapshot: DELETE FROM public.index_usage_snapshots WHERE snapshot_date < current_date - interval '180 days';
--   capture_slow_queries: DELETE FROM public.slow_query_alerts WHERE captured_at < now() - INTERVAL '30 days'; GET DIAGNOSTICS v_deleted = ROW_COUNT;
--   detect_query_regressions: DELETE FROM public.performance_alerts WHERE created_at < now() - INTERVAL '30 days'; GET DIAGNOSTICS v_deleted = ROW_COUNT;
--   snapshot_table_bloat: DELETE FROM public.bloat_snapshots WHERE snapshot_date < CURRENT_DATE - INTERVAL '90 days'; GET DIAGNOSTICS v_deleted = ROW_COUNT;

DO $pausa$
DECLARE
  r record;
BEGIN
  -- Sem pg_cron (ensaio do zero no CI, banco local) não há o que pausar.
  IF to_regclass('cron.job') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'cron' AND p.proname = 'alter_job')
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('cron.job') AND attname = 'active') THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE active AND jobname IN (
       'cleanup-rpc-obs-metrics-daily',
       'pgss-baseline-cleanup'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;

CREATE OR REPLACE FUNCTION public.cleanup_log_tables()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_start      timestamptz := now();
  v_result     jsonb := '{}'::jsonb;
  v_log_id     uuid;
  v_rec        RECORD;
  v_deleted    bigint;
  v_arquivados bigint;
  -- Nunca apagadas, mesmo com prazo em retencao_politicas (regra do dono).
  v_protegidas CONSTANT text[] := ARRAY[
    'audit_logs', 'audit_logs_default', 'security_audit_logs', 'user_action_audit',
    'auditoria_financeira', 'asaas_audit_trail', 'tax_audit_trail',
    'elisao_creditos_auditoria', 'overlay_rejeicoes_auditoria', 'auth_logs',
    'sso_login_attempts', 'scim_operations_log', 'ci_security_gate_events',
    'integrity_alerts',
    'historico_cobranca', 'historico_cobranca_whatsapp', 'historico_cobrancas_boletos',
    'historico_conciliacao_ia', 'historico_analises_preditivas', 'historico_score_saude',
    'logs_baixa_automatica', 'logs_conciliacao_retroativa', 'eventos_contabilizacao_log',
    'nfe_eventos', 'conformidade_snapshots', 'catalogos_tributarios_health_history',
    'lalamove_status_history', 'tracking_events', 'notification_history',
    'digest_envios_log', 'alerts_sent',
    'webhooks_log', 'bitrix_sync_logs', 'bitrix_webhook_events', 'bling_sync_logs',
    'bling_webhook_events', 'n8n_dispatch_logs'
  ];
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('cleanup_log_tables')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  INSERT INTO public.cron_job_logs (job_name, executed_at)
  VALUES ('daily-log-retention', v_start)
  RETURNING id INTO v_log_id;

  -- FIN-13: nada e apagado da trilha; o que vence a janela vai para
  -- audit_logs_arquivo (5 anos financeiro, 180 dias o resto).
  v_arquivados := public.arquivar_audit_logs(180, 5);
  v_result := v_result || jsonb_build_object('audit_logs_arquivados', v_arquivados);

  FOR v_rec IN
    SELECT tabela, coluna, dias, filtro
      FROM public.retencao_politicas
     WHERE ativo IS TRUE
       AND dias IS NOT NULL
       AND coluna IS NOT NULL
       AND split_part(tabela, '.', -1) <> ALL (v_protegidas)
       -- Guardar tudo: só cache, contador de limite e histórico do agendador são apagados.
       AND split_part(tabela, '.', -1) IN ('cnpja_cache', 'regime_decision_cache', 'rate_limit_logs', 'cron_job_logs')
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
    'politicas_aplicadas', (
      SELECT count(*) FROM public.retencao_politicas
       WHERE ativo AND dias IS NOT NULL AND split_part(tabela, '.', -1) <> ALL (v_protegidas)
         AND split_part(tabela, '.', -1) IN ('cnpja_cache', 'regime_decision_cache', 'rate_limit_logs', 'cron_job_logs')
    ),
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
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_login_attempts()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM login_attempts
  WHERE last_attempt_at < now() - interval '7 days';
  
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  
  RETURN v_deleted;
END;
$function$;

CREATE OR REPLACE FUNCTION public.capture_index_usage_snapshot()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_linhas integer;
BEGIN
  INSERT INTO public.index_usage_snapshots (
    snapshot_date, schema_name, table_name, index_name,
    idx_scan, size_bytes, is_unique, is_primary
  )
  SELECT current_date,
         s.schemaname,
         s.relname,
         s.indexrelname,
         s.idx_scan,
         pg_relation_size(s.indexrelid),
         i.indisunique,
         i.indisprimary
  FROM pg_stat_user_indexes s
  JOIN pg_index i ON i.indexrelid = s.indexrelid
  WHERE s.schemaname = 'public'
  ON CONFLICT (snapshot_date, schema_name, index_name) DO UPDATE
     SET idx_scan = EXCLUDED.idx_scan,
         size_bytes = EXCLUDED.size_bytes;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;

  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.

  RETURN v_linhas;
END
$function$;

CREATE OR REPLACE FUNCTION public.capture_slow_queries(threshold_ms numeric DEFAULT 500)
 RETURNS TABLE(captured integer, deleted_old integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'extensions'
AS $function$
DECLARE
  v_captured INTEGER := 0;
  v_deleted INTEGER := 0;
  v_has_pgss BOOLEAN;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'access denied: admin role required' USING ERRCODE = '42501';
  END IF;

  IF NOT pg_try_advisory_xact_lock(hashtext('capture_slow_queries')) THEN
    RETURN QUERY SELECT 0, 0; RETURN;
  END IF;

  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements') INTO v_has_pgss;
  IF NOT v_has_pgss THEN
    RETURN QUERY SELECT 0, 0; RETURN;
  END IF;

  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  v_deleted := 0;

  WITH slow AS (
    SELECT s.queryid, LEFT(regexp_replace(s.query, '\s+', ' ', 'g'), 2000) AS query_normalized,
           s.calls, ROUND(s.mean_exec_time::numeric, 3) AS mean_exec_ms,
           ROUND(s.total_exec_time::numeric, 3) AS total_exec_ms,
           ROUND(s.max_exec_time::numeric, 3) AS max_exec_ms,
           s.rows AS rows_returned,
           CASE WHEN s.mean_exec_time >= 2000 THEN 'critical'
                WHEN s.mean_exec_time >= 1000 THEN 'warning'
                ELSE 'info' END AS severity
    FROM extensions.pg_stat_statements s
    WHERE s.mean_exec_time >= threshold_ms
      AND s.query !~* '^\s*(EXPLAIN|SET|SHOW|BEGIN|COMMIT|ROLLBACK|DEALLOCATE)'
      AND s.query !~* 'pg_stat_statements|capture_slow_queries'
    ORDER BY s.mean_exec_time DESC LIMIT 20
  ), ins AS (
    INSERT INTO public.slow_query_alerts (
      queryid, query_normalized, calls, mean_exec_ms,
      total_exec_ms, max_exec_ms, rows_returned, severity
    )
    SELECT queryid, query_normalized, calls, mean_exec_ms,
           total_exec_ms, max_exec_ms, rows_returned, severity FROM slow
    RETURNING 1
  )
  SELECT COUNT(*)::INTEGER INTO v_captured FROM ins;

  INSERT INTO public.query_telemetry (operation, table_name, duration_ms, severity, error_message, created_at)
  SELECT 'slow_query_capture', 'pg_stat_statements',
         LEAST(mean_exec_ms::integer, 2147483647), severity,
         LEFT(query_normalized, 500), now()
  FROM public.slow_query_alerts
  WHERE captured_at > now() - INTERVAL '1 minute'
    AND severity IN ('warning','critical');

  RETURN QUERY SELECT v_captured, v_deleted;
END;
$function$;

CREATE OR REPLACE FUNCTION public.detect_query_regressions()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'extensions'
AS $function$
DECLARE
  v_start TIMESTAMPTZ := clock_timestamp();
  v_alerts_qt INTEGER := 0;
  v_alerts_pgss INTEGER := 0;
  v_deleted INTEGER := 0;
  v_has_pgss BOOLEAN;
BEGIN
  -- Advisory lock: evita execução concorrente
  IF NOT pg_try_advisory_xact_lock(hashtext('detect_query_regressions')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  ------------------------------------------------------------------
  -- A) Regressões em query_telemetry (janela 15min vs baseline 7d)
  ------------------------------------------------------------------
  WITH recent AS (
    SELECT
      COALESCE(rpc_name, table_name, operation) AS alert_key,
      operation,
      table_name,
      rpc_name,
      percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)::numeric AS p95_ms,
      COUNT(*) AS n
    FROM public.query_telemetry
    WHERE created_at > now() - INTERVAL '15 minutes'
      AND operation NOT IN ('slow_query_capture','perf_alert','bloat_monitor')
      AND duration_ms IS NOT NULL
    GROUP BY 1, 2, 3, 4
    HAVING COUNT(*) >= 5
  ),
  baseline AS (
    SELECT
      COALESCE(rpc_name, table_name, operation) AS alert_key,
      percentile_cont(0.50) WITHIN GROUP (ORDER BY duration_ms)::numeric AS median_ms,
      percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)::numeric AS p95_baseline
    FROM public.query_telemetry
    WHERE created_at BETWEEN now() - INTERVAL '7 days' AND now() - INTERVAL '15 minutes'
      AND operation NOT IN ('slow_query_capture','perf_alert','bloat_monitor')
      AND duration_ms IS NOT NULL
    GROUP BY 1
    HAVING COUNT(*) >= 20
  ),
  regressions AS (
    SELECT
      r.alert_key,
      r.operation,
      r.table_name,
      r.rpc_name,
      r.p95_ms AS current_p95,
      b.p95_baseline AS baseline_p95,
      b.median_ms AS baseline_median,
      r.n AS sample_count,
      CASE
        WHEN r.p95_ms >= 3000 OR r.p95_ms >= 3 * b.p95_baseline THEN 'critical'
        WHEN r.p95_ms >= 1000 OR r.p95_ms >= 2 * b.p95_baseline THEN 'warning'
        ELSE 'info'
      END AS severity
    FROM recent r
    JOIN baseline b USING (alert_key)
    WHERE r.p95_ms >= 500
      AND r.p95_ms >= 2 * NULLIF(b.p95_baseline, 0)
  ), ins AS (
    INSERT INTO public.performance_alerts (
      source, alert_key, alert_hour, severity, reason,
      current_value, baseline_value, ratio, sample_count, metadata
    )
    SELECT
      'query_telemetry',
      alert_key,
      date_trunc('hour', now()),
      severity,
      format('p95 %sms (baseline %sms) — regressão %sx',
        round(current_p95), round(baseline_p95),
        round(current_p95 / NULLIF(baseline_p95, 0), 2)),
      round(current_p95, 2),
      round(baseline_p95, 2),
      round(current_p95 / NULLIF(baseline_p95, 0), 2),
      sample_count,
      jsonb_build_object(
        'operation', operation,
        'table_name', table_name,
        'rpc_name', rpc_name,
        'baseline_median_ms', round(baseline_median, 2)
      )
    FROM regressions
    ON CONFLICT (source, alert_key, alert_hour) DO UPDATE
      SET severity = CASE
        WHEN EXCLUDED.severity = 'critical' THEN 'critical'
        WHEN performance_alerts.severity = 'critical' THEN 'critical'
        WHEN EXCLUDED.severity = 'warning' OR performance_alerts.severity = 'warning' THEN 'warning'
        ELSE 'info'
      END,
      current_value = GREATEST(performance_alerts.current_value, EXCLUDED.current_value),
      ratio = GREATEST(performance_alerts.ratio, EXCLUDED.ratio),
      reason = EXCLUDED.reason
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_alerts_qt FROM ins;

  ------------------------------------------------------------------
  -- B) Thresholds absolutos em pg_stat_statements
  ------------------------------------------------------------------
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements')
    INTO v_has_pgss;

  IF v_has_pgss THEN
    WITH pgss AS (
      SELECT
        s.queryid::text AS alert_key,
        LEFT(regexp_replace(s.query, '\s+', ' ', 'g'), 500) AS snippet,
        s.calls,
        s.mean_exec_time AS mean_ms,
        s.max_exec_time AS max_ms,
        CASE
          WHEN s.mean_exec_time >= 3000 THEN 'critical'
          WHEN s.mean_exec_time >= 1000 THEN 'warning'
          WHEN s.mean_exec_time >= 300 THEN 'info'
          ELSE NULL
        END AS severity
      FROM extensions.pg_stat_statements s
      WHERE s.calls >= 20
        AND s.mean_exec_time >= 300
        AND s.query !~* '^\s*(EXPLAIN|SET|SHOW|BEGIN|COMMIT|ROLLBACK|DEALLOCATE|VACUUM|ANALYZE)'
        AND s.query !~* 'pg_stat_statements|detect_query_regressions|capture_slow_queries|monitor_table_bloat|snapshot_table_bloat'
    ), ins AS (
      INSERT INTO public.performance_alerts (
        source, alert_key, alert_hour, severity, reason,
        current_value, baseline_value, ratio, sample_count,
        query_snippet, metadata
      )
      SELECT
        'pg_stat_statements',
        alert_key,
        date_trunc('hour', now()),
        severity,
        format('mean_exec %sms em %s execuções (max %sms)',
          round(mean_ms::numeric, 1), calls, round(max_ms::numeric, 1)),
        round(mean_ms::numeric, 2),
        NULL,
        NULL,
        calls,
        snippet,
        jsonb_build_object('max_exec_ms', round(max_ms::numeric, 2))
      FROM pgss
      WHERE severity IS NOT NULL
      ON CONFLICT (source, alert_key, alert_hour) DO UPDATE
        SET severity = CASE
          WHEN EXCLUDED.severity = 'critical' THEN 'critical'
          WHEN performance_alerts.severity = 'critical' THEN 'critical'
          WHEN EXCLUDED.severity = 'warning' OR performance_alerts.severity = 'warning' THEN 'warning'
          ELSE 'info'
        END,
        current_value = GREATEST(performance_alerts.current_value, EXCLUDED.current_value),
        sample_count = EXCLUDED.sample_count,
        reason = EXCLUDED.reason,
        query_snippet = EXCLUDED.query_snippet
      RETURNING 1
    )
    SELECT COUNT(*) INTO v_alerts_pgss FROM ins;
  END IF;

  ------------------------------------------------------------------
  -- C) Retenção: 30 dias
  ------------------------------------------------------------------
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  v_deleted := 0;

  ------------------------------------------------------------------
  -- D) Espelhar métricas no dashboard unificado
  ------------------------------------------------------------------
  INSERT INTO public.query_telemetry (operation, table_name, duration_ms, severity, error_message, created_at)
  VALUES (
    'perf_alert',
    'performance_alerts',
    (v_alerts_qt + v_alerts_pgss),
    CASE WHEN (v_alerts_qt + v_alerts_pgss) = 0 THEN 'info'
         WHEN (v_alerts_qt + v_alerts_pgss) >= 5 THEN 'warning'
         ELSE 'info' END,
    format('QT=%s | PGSS=%s | deleted=%s', v_alerts_qt, v_alerts_pgss, v_deleted),
    now()
  );

  RETURN jsonb_build_object(
    'success', true,
    'alerts_query_telemetry', v_alerts_qt,
    'alerts_pg_stat_statements', v_alerts_pgss,
    'deleted_old', v_deleted,
    'duration_ms', EXTRACT(MILLISECONDS FROM (now() - v_start))::integer
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.snapshot_table_bloat()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$ DECLARE
  v_inserted INTEGER := 0;
  v_updated INTEGER := 0;
  v_deleted INTEGER := 0;
  v_alertas INTEGER := 0;
  v_start TIMESTAMPTZ := clock_timestamp();
BEGIN
  -- Advisory lock: evita execução concorrente
  IF NOT pg_try_advisory_xact_lock(hashtext('snapshot_table_bloat')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  -- UPSERT do snapshot do dia
  WITH ins AS (
    INSERT INTO public.bloat_snapshots (
      snapshot_date, table_name, live_rows, dead_rows, dead_ratio_pct,
      total_size_bytes, total_size_pretty,
      last_autovacuum, last_vacuum, autovacuum_count
    )
    SELECT
      CURRENT_DATE,
      v.table_name::text,
      v.live_rows,
      v.dead_rows,
      v.dead_ratio_pct,
      v.total_size_bytes,
      v.total_size_pretty,
      v.last_autovacuum,
      v.last_vacuum,
      v.autovacuum_count
    FROM public.v_table_bloat v
    ON CONFLICT (snapshot_date, table_name) DO UPDATE SET
      live_rows = EXCLUDED.live_rows,
      dead_rows = EXCLUDED.dead_rows,
      dead_ratio_pct = EXCLUDED.dead_ratio_pct,
      total_size_bytes = EXCLUDED.total_size_bytes,
      total_size_pretty = EXCLUDED.total_size_pretty,
      last_autovacuum = EXCLUDED.last_autovacuum,
      last_vacuum = EXCLUDED.last_vacuum,
      autovacuum_count = EXCLUDED.autovacuum_count
    RETURNING (xmax = 0) AS was_insert
  )
  SELECT
    COUNT(*) FILTER (WHERE was_insert),
    COUNT(*) FILTER (WHERE NOT was_insert)
  INTO v_inserted, v_updated
  FROM ins;

  -- Executa também o monitor de alertas
  BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'access denied: admin role required' USING ERRCODE = '42501';
  END IF;

    PERFORM public.monitor_table_bloat();
    SELECT COUNT(*) INTO v_alertas
      FROM public.query_telemetry
     WHERE operation = 'bloat_monitor'
       AND created_at > v_start;
  EXCEPTION WHEN OTHERS THEN
    -- Nunca falhar o snapshot por causa do monitor
    NULL;
  END;

  -- Retenção: 90 dias de snapshots
  -- Guardar tudo: o apagamento por idade foi retirado desta rotina.
  v_deleted := 0;

  -- Log em cron_job_logs
  INSERT INTO public.cron_job_logs (
    job_name, executed_at, completed_at, duration_ms, success, result
  ) VALUES (
    'snapshot-table-bloat-daily',
    v_start,
    now(),
    EXTRACT(MILLISECONDS FROM (now() - v_start))::integer,
    true,
    jsonb_build_object(
      'inserted', v_inserted,
      'updated', v_updated,
      'deleted_old', v_deleted,
      'alertas_gerados', v_alertas
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'inserted', v_inserted,
    'updated', v_updated,
    'deleted_old', v_deleted,
    'alertas_gerados', v_alertas,
    'duration_ms', EXTRACT(MILLISECONDS FROM (now() - v_start))::integer
  );
END;
$function$;
