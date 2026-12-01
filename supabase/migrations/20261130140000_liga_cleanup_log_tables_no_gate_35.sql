-- ============================================================================
-- Liga cleanup_log_tables() na governança data-driven do Gate #35
-- ----------------------------------------------------------------------------
-- Por quê: a migration 20260730125124 criou public.retencao_politicas +
-- public.purge_old_rows()/maintain_monthly_partitions() em produção, mas
-- cleanup_log_tables() nunca foi migrada para consultá-los: continuava com
-- DELETE hardcoded por tabela. O próprio repo (db/functions/retention/
-- cleanup_log_tables.sql, .lovable/memory/architecture/retencao-de-dados.md)
-- documenta a versão data-driven como se já estivesse em produção.
--
-- Confirmado em produção antes desta migration: retencao_politicas já tinha
-- 66 linhas (58 com TTL ativo) cadastradas, incluindo uma linha
-- 'public.audit_logs' (180d) adicionada depois por outro agente ao notar que
-- a tabela não é particionada (a linha original do seed, 'audit_logs_default',
-- nunca existiu em produção: to_regclass é NULL) — mas nenhuma das 66 linhas
-- era de fato lida pela função.
--
-- Mudança:
-- 1) cleanup_log_tables() passa a fazer FOR ... LOOP sobre retencao_politicas
--    (ativo AND dias IS NOT NULL), chamando purge_old_rows() por tabela —
--    ativa purga real para ~50 tabelas que cresciam sem nenhum controle.
-- 2) audit_logs fica ISENTA do loop genérico: retencao_politicas tem
--    UNIQUE(tabela), não dá pra expressar 2 janelas de retenção pra mesma
--    tabela. Mantém o DELETE dedicado já aplicado na 20261130140000 (sessão
--    anterior, mesma sessão de trabalho): 5 anos pras 6 tabelas financeiras
--    (contas_pagar, contas_receber, transacoes_bancarias, contas_bancarias,
--    boletos, lancamentos_contabeis — guarda fiscal/contábil), 180 dias pro
--    resto (ex.: user_roles, permissions).
-- 3) UPDATE na linha 'public.audit_logs' de retencao_politicas: dias/coluna
--    NULL (isenção documentada no motivo) em vez do 180d que nunca foi de
--    fato aplicado por essa linha (a função nunca a lia).
-- 4) maintain_monthly_partitions() NAO foi adicionada aqui dentro (o Gate #35
--    original chamava a cada execução diária): já roda em cron próprio
--    ('maintain-monthly-partitions', mensal, dia 1 à meia-noite) — duplicar
--    seria redundante.
--
-- Idempotente (CREATE OR REPLACE + UPDATE determinístico); sem CONCURRENTLY.
-- Não cria/remove function, policy, table ou index — não deveria afetar o
-- Gate #26 (baseline de contagens).
-- ============================================================================

UPDATE public.retencao_politicas
   SET coluna = NULL,
       dias   = NULL,
       motivo = 'Isenta do loop genérico: retencao_politicas tem UNIQUE(tabela) e não suporta 2 janelas de retenção para a mesma tabela. audit_logs precisa de 5 anos para as 6 tabelas financeiras (contas_pagar, contas_receber, transacoes_bancarias, contas_bancarias, boletos, lancamentos_contabeis — guarda fiscal/contábil) e 180 dias para o resto (ex.: user_roles, permissions). Tratada com DELETE dedicado dentro de cleanup_log_tables(), antes do loop sobre esta tabela.'
 WHERE tabela = 'public.audit_logs';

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

  -- audit_logs: ver nota 2) acima. Idêntico ao aplicado na 20261130140000.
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
    -- Tabela pode ter sido removida por migration posterior: nunca aborta o job.
    IF to_regclass(v_rec.tabela) IS NULL THEN
      CONTINUE;
    END IF;

    BEGIN
      v_deleted := public.purge_old_rows(
        v_rec.tabela::regclass, v_rec.coluna, v_rec.dias, v_rec.filtro
      );
    EXCEPTION WHEN OTHERS THEN
      -- Uma política inválida não pode impedir a purga das demais.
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
$function$;

COMMENT ON FUNCTION public.cleanup_log_tables() IS
  'Retenção diária (cron daily-log-retention): audit_logs tratada à parte (5 anos para contas_pagar/contas_receber/transacoes_bancarias/contas_bancarias/boletos/lancamentos_contabeis, 180d pro resto — retencao_politicas não suporta 2 TTLs por tabela). Todas as outras tabelas (58 políticas ativas em 2026-11-30, incluindo ~50 antes sem nenhuma purga) via loop data-driven sobre public.retencao_politicas + public.purge_old_rows() (Gate #35). maintain_monthly_partitions() já roda em cron próprio (maintain-monthly-partitions, mensal) — não duplicado aqui.';

NOTIFY pgrst, 'reload schema';
