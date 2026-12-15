-- Regra do dono (14 e 15/12/2026): nenhuma informacao e apagada do sistema.
--
-- A rotina diaria de retencao apaga auditoria e historico por idade:
--
--   daily-log-retention  0 3 * * *  SELECT public.cleanup_log_tables();
--
-- Ela alcanca a primeira linha de audit_logs em 27/12/2026 03:00 UTC (180 dias; 5 anos
-- para as tabelas financeiras) e aplica 57 politicas de public.retencao_politicas, das
-- quais 36 sao trilha de auditoria, historico financeiro ou fiscal, evento de negocio ou
-- registro de integracao.
--
-- O que muda em cleanup_log_tables(), e so nela:
--   1. sai o DELETE de audit_logs;
--   2. o laco pula as tabelas listadas em v_protegidas, qualquer que seja a politica.
-- O lixo tecnico (cache, limite de requisicao, telemetria, log de execucao) continua limpo
-- pelas outras 21 politicas. Horario, retorno, trava, registro em cron_job_logs e isolamento
-- de erro por tabela ficam iguais. A rotina continua na agenda.
--
-- Nenhuma linha de dado e tocada, nem em retencao_politicas. Efeito visivel: o painel de
-- retencao segue mostrando o prazo antigo e "aguardando purga" nas tabelas protegidas.
--
-- Rollback: recriar a funcao e o comentario com o corpo da
-- 20261130140000_liga_cleanup_log_tables_no_gate_35.sql.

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
  v_rec     RECORD;
  v_deleted bigint;
  -- Nunca apagadas, mesmo com prazo em retencao_politicas (regra do dono).
  v_protegidas CONSTANT text[] := ARRAY[
    -- auditoria, acesso e seguranca
    'audit_logs', 'audit_logs_default', 'security_audit_logs', 'user_action_audit',
    'auditoria_financeira', 'asaas_audit_trail', 'tax_audit_trail',
    'elisao_creditos_auditoria', 'overlay_rejeicoes_auditoria', 'auth_logs',
    'sso_login_attempts', 'scim_operations_log', 'ci_security_gate_events',
    'integrity_alerts',
    -- historico financeiro e fiscal
    'historico_cobranca', 'historico_cobranca_whatsapp', 'historico_cobrancas_boletos',
    'historico_conciliacao_ia', 'historico_analises_preditivas', 'historico_score_saude',
    'logs_baixa_automatica', 'logs_conciliacao_retroativa', 'eventos_contabilizacao_log',
    'nfe_eventos', 'conformidade_snapshots', 'catalogos_tributarios_health_history',
    -- eventos de negocio e comunicacao
    'lalamove_status_history', 'tracking_events', 'notification_history',
    'digest_envios_log', 'alerts_sent',
    -- registro de integracao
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

  FOR v_rec IN
    SELECT tabela, coluna, dias, filtro
      FROM public.retencao_politicas
     WHERE ativo IS TRUE AND dias IS NOT NULL
       AND split_part(tabela, '.', -1) <> ALL (v_protegidas)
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

REVOKE ALL ON FUNCTION public.cleanup_log_tables() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_log_tables() TO service_role;

COMMENT ON FUNCTION public.cleanup_log_tables() IS
  'Limpeza diaria de lixo tecnico (cron daily-log-retention): aplica public.retencao_politicas via public.purge_old_rows(), exceto nas tabelas de v_protegidas. Auditoria, historico financeiro/fiscal, evento de negocio e registro de integracao nunca sao apagados (regra do dono, 12/2026).';
