CREATE OR REPLACE FUNCTION public.emitir_token_reset_senha(p_user_email text, p_ttl_minutos integer DEFAULT 60)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_user_id uuid;
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'acesso_negado' USING ERRCODE = '42501';
  END IF;
  IF p_ttl_minutos IS NULL OR p_ttl_minutos < 5 OR p_ttl_minutos > 1440 THEN
    RAISE EXCEPTION 'ttl_invalido' USING ERRCODE = '22023';
  END IF;
  SELECT u.id INTO v_user_id FROM auth.users u WHERE lower(u.email) = lower(btrim(p_user_email)) LIMIT 1;
  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.password_reset_tokens (user_id, token_hash, expires_at)
  VALUES (
    v_user_id,
    encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
    now() + make_interval(mins => p_ttl_minutos)
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$
