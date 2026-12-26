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
$function$
