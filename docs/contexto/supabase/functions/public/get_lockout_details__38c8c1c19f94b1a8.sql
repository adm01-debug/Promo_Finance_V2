CREATE OR REPLACE FUNCTION public.get_lockout_details(_email text)
 RETURNS TABLE(is_locked boolean, remaining_minutes integer, lockout_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_attempts integer := 0;
  v_last_attempt timestamptz;
  v_locked_until timestamptz;
  v_escala integer := 0;
  v_lockout_duration_minutes integer := 15;
BEGIN
  SELECT count(*)::integer,
         max(last_attempt_at),
         max(locked_until),
         max(attempt_count)
    INTO v_attempts, v_last_attempt, v_locked_until, v_escala
  FROM public.login_attempts
  WHERE lower(email) = lower(btrim(_email));

  IF v_locked_until IS NOT NULL AND v_locked_until > now() THEN
    is_locked := true;
    remaining_minutes := GREATEST(
      ceil(EXTRACT(EPOCH FROM (v_locked_until - now())) / 60.0)::integer,
      1
    );
    lockout_count := GREATEST((COALESCE(v_escala, 0) / 5), 1);
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_attempts >= 5
     AND v_last_attempt > now() - (v_lockout_duration_minutes || ' minutes')::interval THEN
    is_locked := true;
    remaining_minutes := GREATEST(
      EXTRACT(MINUTE FROM (v_last_attempt + (v_lockout_duration_minutes || ' minutes')::interval)
              - now())::integer,
      0
    );
    lockout_count := (v_attempts / 5)::integer;
  ELSE
    is_locked := false;
    remaining_minutes := 0;
    lockout_count := 0;
  END IF;

  RETURN NEXT;
END;
$function$
