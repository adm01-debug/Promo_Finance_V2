-- COV-002 (auditoria 2026-11-20): migrations 20260418140233/141743/143540
-- estão no ledger de produção como aplicadas, mas fn_audit_tributario nunca
-- existiu (confirmado via pg_proc — 0 resultados) e nenhuma das 4 tabelas
-- tinha trigger de auditoria (só updated_at). A tabela auditoria_tributaria,
-- a view vw_auditoria_tributaria_recente e a UI (AuditoriaTributariaTab,
-- registrada em AdminSystemHealth.tsx) já existiam — só a função/triggers
-- que alimentam a trilha estavam faltando, deixando a aba sempre vazia.

-- auditoria_tributaria só tem policy de SELECT (admin + empresa_acessivel) —
-- sem SECURITY DEFINER o INSERT do trigger seria recusado pelo RLS.
CREATE OR REPLACE FUNCTION public.fn_audit_tributario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  INSERT INTO public.auditoria_tributaria
    (empresa_id, user_id, user_email, acao, entidade_tipo, entidade_id,
     payload_anterior, payload_novo, criado_em)
  VALUES (
    COALESCE(NEW.empresa_id, OLD.empresa_id),
    auth.uid(),
    (auth.jwt() ->> 'email'),
    TG_OP,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
    now()
  );
  RETURN COALESCE(NEW, OLD);
END;
$function$;

DROP TRIGGER IF EXISTS trg_audit_apuracoes_tributarias ON public.apuracoes_tributarias;
CREATE TRIGGER trg_audit_apuracoes_tributarias
  AFTER INSERT OR UPDATE OR DELETE ON public.apuracoes_tributarias
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_tributario();

DROP TRIGGER IF EXISTS trg_audit_regime_decision_cache ON public.regime_decision_cache;
CREATE TRIGGER trg_audit_regime_decision_cache
  AFTER INSERT OR UPDATE OR DELETE ON public.regime_decision_cache
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_tributario();

DROP TRIGGER IF EXISTS trg_audit_verificacoes_conformidade ON public.verificacoes_conformidade;
CREATE TRIGGER trg_audit_verificacoes_conformidade
  AFTER INSERT OR UPDATE OR DELETE ON public.verificacoes_conformidade
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_tributario();

DROP TRIGGER IF EXISTS trg_audit_relatorios_tributarios_agendados ON public.relatorios_tributarios_agendados;
CREATE TRIGGER trg_audit_relatorios_tributarios_agendados
  AFTER INSERT OR UPDATE OR DELETE ON public.relatorios_tributarios_agendados
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_tributario();
