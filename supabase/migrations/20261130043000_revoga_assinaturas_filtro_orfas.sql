-- COV-001 (auditoria 2026-11-20): migrations 20260423132042/20260422120756
-- estão no ledger de produção como aplicadas, mas can_access_saved_filter e
-- fn_revoke_orphan_saved_filter_subscriptions nunca existiram (confirmado via
-- pg_proc — 0 resultados). src/hooks/savedFilterDedup.ts já tem a camada 3
-- (checkShouldDispatch rejeita com 'permission_revoked') e
-- .lovable/memory/features/saved-filter-permission-revocation.md descreve a
-- camada 1 (banco, autoritativa) como já existente — sem ela, um usuário que
-- perde acesso a um filtro (ficou privado, mudou de empresa/papel, filtro
-- excluído, membresia desativada) continua recebendo alertas até a camada 3
-- cobrir o caso específico de subscriptionUserId != currentUserId, o que não
-- cobre "o próprio dono perdeu acesso ao filtro de outra pessoa".

-- Espelha exatamente a policy saved_filters_select (RLS) — mesma definição
-- de "quem pode ver este filtro", parametrizada por usuário em vez de
-- auth.uid() (dentro do trigger não há sessão).
-- Assinatura mantida igual à de 20260422120756 (_filter_id, _user_id).
-- Renomear a ordem dos parâmetros exigiria DROP ... CASCADE, derrubando
-- as 2 policies de saved_filter_subscriptions e o trigger de dedup que a
-- chamam — e, se a ordem invertesse sem DROP, esses call sites
-- (can_access_saved_filter(saved_filter_id, auth.uid())) passariam a
-- comparar user_id com filter_id, liberando acesso indevido.
CREATE OR REPLACE FUNCTION public.can_access_saved_filter(_filter_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.saved_filters sf
    WHERE sf.id = _filter_id
      AND (
        sf.user_id = _user_id
        OR (
          sf.is_shared AND sf.empresa_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.user_empresas ue
            WHERE ue.empresa_id = sf.empresa_id AND ue.user_id = _user_id AND ue.ativo = true
          )
          AND EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = _user_id AND ur.role = ANY (sf.shared_with_roles)
          )
        )
      )
  )
$function$;

CREATE OR REPLACE FUNCTION public.fn_revoke_orphan_saved_filter_subscriptions()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_row record;
BEGIN
  IF TG_TABLE_NAME = 'saved_filters' THEN
    FOR v_row IN
      SELECT s.id, s.user_id FROM public.saved_filter_subscriptions s
      WHERE s.saved_filter_id = COALESCE(NEW.id, OLD.id)
    LOOP
      IF NOT public.can_access_saved_filter(COALESCE(NEW.id, OLD.id), v_row.user_id) THEN
        DELETE FROM public.saved_filter_subscriptions WHERE id = v_row.id;
      END IF;
    END LOOP;
  ELSIF TG_TABLE_NAME = 'user_empresas' THEN
    FOR v_row IN
      SELECT s.id, s.saved_filter_id FROM public.saved_filter_subscriptions s
      JOIN public.saved_filters sf ON sf.id = s.saved_filter_id
      WHERE s.user_id = COALESCE(NEW.user_id, OLD.user_id) AND sf.is_shared
    LOOP
      IF NOT public.can_access_saved_filter(v_row.saved_filter_id, COALESCE(NEW.user_id, OLD.user_id)) THEN
        DELETE FROM public.saved_filter_subscriptions WHERE id = v_row.id;
      END IF;
    END LOOP;
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_revoke_orphan_subs_saved_filters ON public.saved_filters;
CREATE TRIGGER trg_revoke_orphan_subs_saved_filters
  AFTER UPDATE OR DELETE ON public.saved_filters
  FOR EACH ROW EXECUTE FUNCTION public.fn_revoke_orphan_saved_filter_subscriptions();

DROP TRIGGER IF EXISTS trg_revoke_orphan_subs_user_empresas ON public.user_empresas;
CREATE TRIGGER trg_revoke_orphan_subs_user_empresas
  AFTER UPDATE OR DELETE ON public.user_empresas
  FOR EACH ROW EXECUTE FUNCTION public.fn_revoke_orphan_saved_filter_subscriptions();
