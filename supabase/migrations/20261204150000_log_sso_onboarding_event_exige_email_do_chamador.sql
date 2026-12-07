-- 20261204150000_log_sso_onboarding_event_exige_email_do_chamador.sql
-- Etapa 045 do plano de QA (ACH-RLS-04).
--
-- PROBLEMA: `public.log_sso_onboarding_event(...)` é SECURITY DEFINER com EXECUTE
-- para `authenticated` (`{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}`)
-- e o corpo era um INSERT cru em `sso_login_attempts`: nenhuma referência a quem
-- chamou. Qualquer usuário logado gravava na trilha de login único do SSO eventos
-- com o e-mail de outra pessoa, e com `_success` à escolha dele.
--
-- SOLUÇÃO: mesma forma de `reset_failed_attempts` (o padrão do projeto para RPC
-- que grava sobre identidade): compara `auth.email()` com o e-mail do evento e
-- levanta 42501 quando não batem. Quando não há sessão (`auth.email()` nulo), segue
-- gravando e marca `context.caller_scope = 'no_session'`, para a linha ficar
-- distinguível de uma gravada pelo próprio usuário em auditoria.
--
-- Assinatura, retorno `void`, SECURITY DEFINER, VOLATILE e `SET search_path`
-- mantidos iguais aos de produção, porque os dois hooks chamam por nome de
-- parâmetro: src/hooks/useSsoOnboardingAudit.ts e src/lib/sso-slo-audit.ts.
--
-- NÃO revogado o EXECUTE de `authenticated` de propósito: os dois hooks chamam a
-- RPC com o JWT do usuário e o revoke apagaria a trilha de onboarding de SSO em
-- silêncio (os hooks só fazem `logger.warn`).
--
-- Corpo anterior, para reverter:
--   DECLARE v_caller text := lower(btrim(auth.email()));
--   BEGIN
--     IF v_caller IS NOT NULL AND lower(btrim(_email)) <> v_caller THEN
--       RAISE EXCEPTION 'Acesso negado: so pode registrar evento do proprio e-mail' USING ERRCODE = '42501';
--     END IF;
--     INSERT INTO public.sso_login_attempts (email, event_type, provider_id, context, success, error_code, error_message)
--     VALUES (_email, _event_type, _provider_id, _context, _success, _error_code, _error_message);
--   END;

CREATE OR REPLACE FUNCTION public.log_sso_onboarding_event(
  _email text,
  _event_type text,
  _provider_id text DEFAULT NULL::text,
  _context jsonb DEFAULT '{}'::jsonb,
  _success boolean DEFAULT true,
  _error_code text DEFAULT NULL::text,
  _error_message text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_caller text := lower(btrim(auth.email()));
  v_context jsonb := coalesce(_context, '{}'::jsonb);
BEGIN
  IF v_caller IS NULL OR v_caller = '' THEN
    -- cron e Edge Function gravam sem sessão: não há e-mail a comparar.
    v_context := v_context || jsonb_build_object('caller_scope', 'no_session');
  ELSIF lower(btrim(_email)) <> v_caller THEN
    RAISE EXCEPTION 'Acesso negado: so pode registrar evento do proprio e-mail'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sso_login_attempts (
    email,
    event_type,
    provider_id,
    context,
    success,
    error_code,
    error_message
  ) VALUES (
    _email,
    _event_type,
    _provider_id,
    v_context,
    _success,
    _error_code,
    _error_message
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.log_sso_onboarding_event(text, text, text, jsonb, boolean, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_sso_onboarding_event(text, text, text, jsonb, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_sso_onboarding_event(text, text, text, jsonb, boolean, text, text) TO service_role;