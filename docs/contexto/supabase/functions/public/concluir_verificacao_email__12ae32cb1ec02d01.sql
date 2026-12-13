CREATE OR REPLACE FUNCTION public.concluir_verificacao_email()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmado timestamptz;
  v_atualizadas integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;
  SELECT u.email::text, u.email_confirmed_at INTO v_email, v_confirmado FROM auth.users u WHERE u.id = v_uid;
  IF v_email IS NULL OR v_confirmado IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.email_verifications ev SET verified_at = v_confirmado
   WHERE ev.user_id = v_uid AND lower(ev.email) = lower(v_email) AND ev.verified_at IS NULL;
  GET DIAGNOSTICS v_atualizadas = ROW_COUNT;
  IF v_atualizadas = 0 AND NOT EXISTS (
    SELECT 1 FROM public.email_verifications ev
     WHERE ev.user_id = v_uid AND lower(ev.email) = lower(v_email) AND ev.verified_at IS NOT NULL
  ) THEN
    INSERT INTO public.email_verifications (user_id, email, token_hash, expires_at, verified_at)
    VALUES (v_uid, v_email, encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex'), v_confirmado, v_confirmado);
    v_atualizadas := 1;
  END IF;
  RETURN v_atualizadas > 0;
END;
$function$
