-- Volta de 20261229193000_log_sso_onboarding_event_guarda_email.sql (PR #1475).
--
-- A migration troca public.log_sso_onboarding_event(...) por uma versao que so
-- compara o e-mail do chamador. A producao ja roda uma versao POSTERIOR: alem
-- da comparacao, marca context.caller_scope = 'no_session' quando nao ha sessao
-- (cron e Edge Function). Aplicar a #1475 APAGA essa marca; a volta devolve o
-- corpo que esta em producao, medido na copia de ensaio.
\set ON_ERROR_STOP on

BEGIN;

DO $guarda$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'log_sso_onboarding_event'
  LIMIT 1;

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'log_sso_onboarding_event nao existe: nada a desfazer.';
  END IF;

  IF v_def LIKE '%caller_scope%' THEN
    RAISE NOTICE 'log_sso_onboarding_event ja esta na versao de producao (caller_scope). Nada a fazer.';
    RETURN;
  END IF;

  IF v_def NOT LIKE '%Acesso negado: so pode registrar evento do proprio e-mail%' THEN
    RAISE EXCEPTION
      'log_sso_onboarding_event nao e a versao da #1475 nem a de producao. NAO sobrescreve funcao desconhecida.';
  END IF;

  -- Guarda: linhas gravadas pela versao da #1475 nao tem caller_scope. Devolver
  -- o corpo de producao nao apaga nada, mas registrar o achado e obrigatorio.
  IF to_regclass('public.sso_login_attempts') IS NOT NULL THEN
    EXECUTE $q$
      SELECT count(*)::text FROM public.sso_login_attempts
       WHERE context IS NOT NULL AND NOT (context ? 'caller_scope')
    $q$ INTO v_def;
  END IF;
  RAISE NOTICE 'linhas sem caller_scope preservadas: %', COALESCE(v_def, '?');
END
$guarda$;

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

COMMIT;
