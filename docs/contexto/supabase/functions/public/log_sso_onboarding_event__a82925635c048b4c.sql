CREATE OR REPLACE FUNCTION public.log_sso_onboarding_event(_email text, _event_type text, _provider_id text DEFAULT NULL::text, _context jsonb DEFAULT '{}'::jsonb, _success boolean DEFAULT true, _error_code text DEFAULT NULL::text, _error_message text DEFAULT NULL::text)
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
$function$
