-- ============================================================================
-- Trilha de auditoria financeira + fim do log forjado + monitor de integridade
-- ----------------------------------------------------------------------------
-- Por quê (estado de produção conferido em 2026-11-28, só com SELECT):
--
-- 1) TRILHA DE AUDITORIA. Nenhuma das 6 tabelas financeiras centrais
--    (contas_pagar, contas_receber, transacoes_bancarias, contas_bancarias,
--    boletos, lancamentos_contabeis) tinha trigger de auditoria: mudança de
--    valor, baixa, troca de conta bancária ou exclusão não deixava rastro em
--    public.audit_logs. Reaproveita public.audit_trigger_generic(), que já
--    audita user_roles, permissions, allowed_ips etc.: SECURITY DEFINER,
--    search_path fixo (public, pg_catalog), dono postgres (BYPASSRLS — grava
--    apesar do FORCE RLS de audit_logs). Grava table_name, record_id (= id),
--    action (TG_OP), old_data/new_data (linha inteira em jsonb), user_id =
--    auth.uid() e user_email do JWT ('system' em cron/service_role); ignora
--    UPDATE sem mudança e nunca bloqueia a escrita (falha vira WARNING).
--    A única coluna que a função assume é id — as 6 tabelas têm id uuid.
--    O BEFORE UPDATE set_updated_at_* só ajusta NEW.updated_at antes do
--    AFTER: sai 1 linha de auditoria por UPDATE, não 2.
--    Colunas sensíveis (contas_receber.chave_pix, boletos.sacado_cpf_cnpj,
--    agência/conta) ficam no snapshot de propósito: troca de chave PIX ou de
--    conta de destino é justamente a fraude que a trilha precisa provar
--    (antes/depois). audit_logs só é legível por admin ("Admins can view
--    audit logs") e não tem UPDATE/DELETE para clientes; quem acessa a
--    empresa já lê esses dados na tabela de origem.
--
-- 2) LOG FORJADO. A policy permissiva "System can insert audit logs"
--    (INSERT TO authenticated WITH CHECK (true)) soma (OR) com a correta
--    audit_logs_insert_self_attributed (user_id = auth.uid() e user_email
--    nulo ou igual ao e-mail do JWT), então qualquer usuário logado gravava
--    eventos em nome de outro user_id/e-mail. Só a policy aberta sai. Os
--    INSERTs diretos do front continuam passando pela self_attributed:
--      - src/pages/AuditLogs.tsx: user_id = user.id, user_email = user.email;
--      - src/components/empresa/EmpresaActionPicker.tsx: user_id = user.id,
--        sem user_email (NULL é aceito).
--    Edge functions gravam com service_role, e toda função SQL que insere em
--    audit_logs é SECURITY DEFINER (dono postgres): nenhuma depende de policy.
--
-- 3) MONITOR DE INTEGRIDADE. O cron integrity-invariants-hourly
--    ('SELECT public.run_integrity_cycle()') rodava um stub
--    (RETURN {'cycle_run_at','status':'ok'}): desde 2026-08-25 nenhuma
--    invariante financeira rodou e nenhum alerta foi encerrado. Restaura o
--    corpo da 20260728122339 (mesma assinatura, RETURNS jsonb), adaptado ao
--    schema de hoje:
--      - check_nfe_xml_path_invariants() de produção não devolve 'success',
--        então o encerramento de 'nfe' nunca rodaria; passa a depender de
--        'alert_hour' (ausente no fallback de erro);
--      - o encerramento após check_integrity_invariants() fica só em
--        'financeiro', o único domínio que ela emite hoje; 'entrega' e
--        'screening' não têm produtor e seriam encerrados sem reavaliação.
--
-- 4) BOTÃO RESOLVER. Existem duas sobrecargas: (uuid) — DEFINER, exige
--    admin — e (uuid, text DEFAULT 'manual') — INVOKER, sem checagem, sem
--    policy de UPDATE em integrity_alerts para authenticated. Por causa do
--    DEFAULT, a chamada do painel (rpc('resolve_integrity_alert',
--    { p_alert_id })) é ambígua: "function
--    public.resolve_integrity_alert(p_alert_id => uuid) is not unique"
--    (42725) — "Resolver" falhava para todos. A sobrecarga (uuid, text) é
--    recriada SEM default (CREATE OR REPLACE não remove default → DROP +
--    CREATE), SECURITY DEFINER e exigindo admin; a chamada só com p_alert_id
--    volta a cair, sem ambiguidade, na (uuid).
--
-- Idempotente; sem CONCURRENTLY.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Trilha de auditoria nas tabelas financeiras
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_audit_contas_pagar ON public.contas_pagar;
CREATE TRIGGER trg_audit_contas_pagar
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

DROP TRIGGER IF EXISTS trg_audit_contas_receber ON public.contas_receber;
CREATE TRIGGER trg_audit_contas_receber
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

DROP TRIGGER IF EXISTS trg_audit_transacoes_bancarias ON public.transacoes_bancarias;
CREATE TRIGGER trg_audit_transacoes_bancarias
  AFTER INSERT OR UPDATE OR DELETE ON public.transacoes_bancarias
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

DROP TRIGGER IF EXISTS trg_audit_contas_bancarias ON public.contas_bancarias;
CREATE TRIGGER trg_audit_contas_bancarias
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_bancarias
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

DROP TRIGGER IF EXISTS trg_audit_boletos ON public.boletos;
CREATE TRIGGER trg_audit_boletos
  AFTER INSERT OR UPDATE OR DELETE ON public.boletos
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

DROP TRIGGER IF EXISTS trg_audit_lancamentos_contabeis ON public.lancamentos_contabeis;
CREATE TRIGGER trg_audit_lancamentos_contabeis
  AFTER INSERT OR UPDATE OR DELETE ON public.lancamentos_contabeis
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_generic();

-- ----------------------------------------------------------------------------
-- 2) audit_logs: remove o INSERT aberto a qualquer usuário logado
-- ----------------------------------------------------------------------------
-- Aborta se a policy correta não existir: sem ela o front perderia o único
-- caminho legítimo de INSERT direto.
DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename  = 'audit_logs'
       AND policyname = 'audit_logs_insert_self_attributed'
       AND cmd        = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'audit_logs_insert_self_attributed ausente: não remover "System can insert audit logs" sem a policy correta';
  END IF;
END
$do$;

DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

-- ----------------------------------------------------------------------------
-- 3) Ciclo de integridade real (substitui o stub)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_integrity_cycle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_core   jsonb := '{}'::jsonb;
  v_nfe    jsonb := '{}'::jsonb;
  v_sefaz  jsonb := '{}'::jsonb;
  v_trib   jsonb := '{}'::jsonb;
  v_esc    jsonb := '{}'::jsonb;
  v_closed integer := 0;
BEGIN
  BEGIN
    v_core := public.check_integrity_invariants();
  EXCEPTION WHEN OTHERS THEN
    v_core := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  IF COALESCE((v_core->>'success')::boolean, false) THEN
    v_closed := v_closed + public.close_stale_integrity_alerts(
      (v_core->>'alert_hour')::timestamptz, ARRAY['financeiro'], interval '0'
    );
  END IF;

  BEGIN
    v_nfe := public.check_nfe_xml_path_invariants();
  EXCEPTION WHEN OTHERS THEN
    v_nfe := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  -- A versão de produção não devolve 'success'; 'alert_hour' só vem quando a
  -- verificação rodou até o fim (o fallback de erro acima não o tem).
  IF (v_nfe->>'alert_hour') IS NOT NULL THEN
    v_closed := v_closed + public.close_stale_integrity_alerts(
      (v_nfe->>'alert_hour')::timestamptz, ARRAY['nfe'], interval '0'
    );
  END IF;

  BEGIN
    v_sefaz := public.sefaz_run_observability_checks();
    v_closed := v_closed + public.close_stale_integrity_alerts(
      date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'
    );
  EXCEPTION WHEN OTHERS THEN
    v_sefaz := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  BEGIN
    v_trib := public.check_catalogos_tributarios_invariants();
    IF COALESCE((v_trib->>'success')::boolean, false) THEN
      v_closed := v_closed + public.close_stale_integrity_alerts(
        (v_trib->>'alert_hour')::timestamptz, ARRAY['tributario'], interval '0'
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_trib := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  BEGIN
    v_esc := public.escalate_stale_integrity_alerts(interval '24 hours');
  EXCEPTION WHEN OTHERS THEN
    v_esc := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  RETURN COALESCE(v_core, '{}'::jsonb) || jsonb_build_object(
    'nfe_xml', v_nfe,
    'sefaz', v_sefaz,
    'tributario', v_trib,
    'escalonamento', v_esc,
    'alertas_encerrados', v_closed
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.run_integrity_cycle() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_integrity_cycle() TO service_role;

COMMENT ON FUNCTION public.run_integrity_cycle() IS
  'Ciclo horário (cron integrity-invariants-hourly): roda as invariantes financeiras, NF-e, SEFAZ e tributárias, encerra alertas não reproduzidos e escala críticos abertos há mais de 24h. DEFINER para gravar em integrity_alerts/performance_alerts; EXECUTE só service_role.';

-- ----------------------------------------------------------------------------
-- 4) resolve_integrity_alert(uuid, text): sem default, DEFINER, só admin
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.resolve_integrity_alert(uuid, text);

CREATE FUNCTION public.resolve_integrity_alert(p_alert_id uuid, p_resolution text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_rows integer := 0;
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(), 'admin'), false) THEN
    RAISE EXCEPTION 'access denied: admin role required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.integrity_alerts
     SET resolved_at     = now(),
         resolved_by     = auth.uid(),
         resolved_reason = 'manual: ' || left(
           COALESCE(NULLIF(btrim(p_resolution), ''), 'encerrado por administrador'), 500)
   WHERE id = p_alert_id
     AND resolved_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$function$;

REVOKE ALL ON FUNCTION public.resolve_integrity_alert(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_integrity_alert(uuid, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.resolve_integrity_alert(uuid, text) IS
  'Encerra manualmente um alerta de integridade com motivo. DEFINER porque authenticated não tem policy de UPDATE em integrity_alerts; exige has_role(admin) (42501). Sem DEFAULT para não ficar ambígua com a sobrecarga (uuid).';

NOTIFY pgrst, 'reload schema';
