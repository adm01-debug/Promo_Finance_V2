CREATE OR REPLACE FUNCTION public.consumir_token_reset_senha()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_hash text;
  v_ip inet;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;
  SELECT t.token_hash INTO v_hash FROM public.password_reset_tokens t
   WHERE t.user_id = v_uid AND t.used_at IS NULL AND t.expires_at > now()
   ORDER BY t.created_at DESC NULLS LAST LIMIT 1;
  IF v_hash IS NULL THEN
    RETURN false;
  END IF;
  BEGIN
    v_ip := NULLIF(btrim(split_part(COALESCE(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '')::inet;
  EXCEPTION WHEN OTHERS THEN
    v_ip := NULL;
  END;
  RETURN public.use_reset_token(v_hash, v_ip);
END;
$function$
