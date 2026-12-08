-- Por quê: has_role() e has_any_role() são o predicado de centenas de policies RLS.
-- A reescrita de 20260728140000_fix_has_any_role.sql tirou os filtros de validade e a
-- função viva passou a responder "tem o papel?" em vez de "o papel ainda vale?"; revogar
-- ou expirar um papel não revogava acesso nenhum. Este arquivo reaplica o corpo VIVO
-- (com a guarda de escopo do chamador, que a versão antiga não tinha) acrescentando as
-- duas cláusulas de 20260518170823:95-96 na subconsulta de target_role de cada função.
-- Reversível: reaplique o corpo capturado por pg_get_functiondef antes desta migration.
-- Medido em 2026-12-04 antes de aplicar: user_roles com 3 linhas, 0 inativas, 0 vencidas.
-- Idempotente: só troca o corpo das funções, nenhuma policy e nenhuma coluna é tocada.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN _user_id IS NULL THEN false
    WHEN (SELECT auth.role()) = 'service_role'
    THEN EXISTS (
      SELECT 1 FROM public.user_roles AS target_role
      WHERE target_role.user_id = _user_id AND target_role.role = _role
          AND COALESCE(target_role.is_active, true) = true
          AND (target_role.expires_at IS NULL OR target_role.expires_at > now())
    )
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN _user_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles AS caller_role
        WHERE caller_role.user_id = (SELECT auth.uid())
          AND caller_role.role = 'admin'::public.app_role
      )
    THEN EXISTS (
      SELECT 1 FROM public.user_roles AS target_role
      WHERE target_role.user_id = _user_id AND target_role.role = _role
          AND COALESCE(target_role.is_active, true) = true
          AND (target_role.expires_at IS NULL OR target_role.expires_at > now())
    )
    ELSE false
  END
$function$;

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles app_role[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN _user_id IS NULL OR _roles IS NULL THEN false
    WHEN (SELECT auth.role()) = 'service_role'
    THEN EXISTS (
      SELECT 1 FROM public.user_roles AS target_role
      WHERE target_role.user_id = _user_id AND target_role.role = ANY (_roles)
          AND COALESCE(target_role.is_active, true) = true
          AND (target_role.expires_at IS NULL OR target_role.expires_at > now())
    )
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN _user_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles AS caller_role
        WHERE caller_role.user_id = (SELECT auth.uid())
          AND caller_role.role = 'admin'::public.app_role
      )
    THEN EXISTS (
      SELECT 1 FROM public.user_roles AS target_role
      WHERE target_role.user_id = _user_id AND target_role.role = ANY (_roles)
          AND COALESCE(target_role.is_active, true) = true
          AND (target_role.expires_at IS NULL OR target_role.expires_at > now())
    )
    ELSE false
  END
$function$;

NOTIFY pgrst, 'reload schema';
