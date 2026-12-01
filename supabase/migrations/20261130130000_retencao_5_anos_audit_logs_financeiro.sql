-- ============================================================================
-- Retenção estendida (5 anos) para a trilha de auditoria financeira
-- ----------------------------------------------------------------------------
-- Por quê: a 20261129060000 criou trg_audit_<tabela> em contas_pagar,
-- contas_receber, transacoes_bancarias, contas_bancarias, boletos e
-- lancamentos_contabeis, gravando em public.audit_logs o antes/depois de
-- toda mudança de valor, baixa, troca de conta/PIX e exclusão nessas
-- tabelas — exatamente a prova que uma disputa ou fraude precisa.
--
-- cleanup_log_tables() (cron diário) apagava audit_logs inteira com mais de
-- 180 dias, sem distinguir origem: a trilha financeira nova teria vida
-- útil de 6 meses. Decisão do dono: manter o rastro financeiro por 5 anos
-- (guarda fiscal/contábil), 180 dias para o resto (permissions, user_roles
-- etc., como já era).
--
-- Dono decide por table_name, a mesma coluna que audit_trigger_generic()
-- grava com TG_TABLE_NAME. Um único DELETE (como no original) para manter
-- GET DIAGNOSTICS contando o total certo; NULL em table_name (não deveria
-- ocorrer, mas por segurança) cai na janela de 180 dias.
--
-- Idempotente (CREATE OR REPLACE); sem CONCURRENTLY.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.cleanup_log_tables()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_start TIMESTAMPTZ := now();
  v_result JSONB := '{}'::jsonb;
  v_count BIGINT;
  v_log_id UUID;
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

  DELETE FROM public.auth_logs WHERE created_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('auth_logs', v_count);

  DELETE FROM public.frontend_error_logs WHERE created_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('frontend_error_logs', v_count);

  DELETE FROM public.frontend_performance_logs WHERE created_at < now() - INTERVAL '14 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('frontend_performance_logs', v_count);

  DELETE FROM public.runtime_error_logs WHERE created_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('runtime_error_logs', v_count);

  DELETE FROM public.query_telemetry WHERE created_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('query_telemetry', v_count);

  DELETE FROM public.rate_limit_logs WHERE created_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('rate_limit_logs', v_count);

  DELETE FROM public.webhooks_log
    WHERE created_at < now() - INTERVAL '60 days'
      AND status NOT IN ('dead','retrying');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('webhooks_log', v_count);

  DELETE FROM public.sso_login_attempts WHERE created_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('sso_login_attempts', v_count);

  DELETE FROM public.cron_job_logs WHERE created_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_result := v_result || jsonb_build_object('cron_job_logs', v_count);

  v_result := v_result || jsonb_build_object(
    'duration_ms', EXTRACT(MILLISECONDS FROM (now() - v_start))::integer,
    'success', true
  );

  UPDATE public.cron_job_logs
     SET completed_at = now(),
         duration_ms = (v_result->>'duration_ms')::integer,
         result = v_result,
         success = true
   WHERE id = v_log_id;

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  UPDATE public.cron_job_logs
     SET completed_at = now(),
         success = false,
         error_message = SQLERRM
   WHERE id = v_log_id;
  RAISE;
END;
$function$;

COMMENT ON FUNCTION public.cleanup_log_tables() IS
  'Retenção diária dos logs: audit_logs fica 5 anos para as 6 tabelas financeiras (contas_pagar, contas_receber, transacoes_bancarias, contas_bancarias, boletos, lancamentos_contabeis — guarda fiscal/contábil, decisão do dono em 2026-11-30) e 180 dias para o resto (ex.: user_roles, permissions); demais tabelas de log com seus prazos originais (auth_logs 90d, webhooks_log 60d, frontend/runtime/query/rate_limit 14-30d, cron_job_logs 30d).';

NOTIFY pgrst, 'reload schema';
