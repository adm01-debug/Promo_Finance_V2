CREATE OR REPLACE FUNCTION public.r2top5_limpa_tentativas(p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(btrim(p_email));
  v_caller text := lower(btrim(auth.email()));
BEGIN
  IF v_email IS NULL OR v_email = '' THEN
    RETURN;
  END IF;

  IF v_caller IS NULL OR v_caller <> v_email THEN
    RAISE EXCEPTION 'permission denied: can only clear own login attempts'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.login_attempts
  SET locked_until = NULL,
      block_reason = NULL,
      attempt_count = 0
  WHERE lower(email) = v_email
    AND (attempt_count > 0 OR locked_until IS NOT NULL);

  DELETE FROM public.login_attempts
  WHERE lower(email) = v_email
    AND NOT counted_as_attempt
    AND created_at > now() - interval '1 hour';
END;
$function$
