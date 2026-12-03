-- ============================================================================
-- audit_logs: fecha o INSERT direto de usuário logado (etapa 025 do QA)
-- ----------------------------------------------------------------------------
-- Por quê: sobrava a policy audit_logs_insert_self_attributed (INSERT TO
-- authenticated), que permite ao próprio usuário gravado forjar eventos na
-- trilha — action EXISTE e user_id/user_email são dele. Quem tem bypass de RLS
-- não precisa dela:
--   - funções SECURITY DEFINER donas postgres (audit_trigger_generic, log_audit,
--     registrar_auditoria_config, registrar_evento_pagar, ...) gravam direto;
--   - Edge Functions gravam com service_role.
-- A policy "System can insert audit logs" (WITH CHECK true) já foi removida em
-- 20261129060000; o DROP IF EXISTS fica como cinto de segurança para ambientes
-- que ainda a tenham.
--
-- Impacto no front: 2 telas gravavam audit_logs diretamente e passam a usar a
-- RPC log_audit (SECURITY DEFINER) — src/pages/AuditLogs.tsx (EXPORT) e
-- src/components/empresa/EmpresaActionPicker.tsx. A leitura
-- ("Admins can view audit logs") não muda.
--
-- Idempotente; sem CONCURRENTLY.
-- ============================================================================

DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_insert_self_attributed ON public.audit_logs;

DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename  = 'audit_logs'
       AND cmd        = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'audit_logs ainda tem policy de INSERT: 025 incompleta';
  END IF;
END
$do$;
