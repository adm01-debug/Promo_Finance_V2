CREATE OR REPLACE FUNCTION public.emitir_verificacao_email()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmado timestamptz;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;
  SELECT u.email::text, u.email_confirmed_at INTO v_email, v_confirmado FROM auth.users u WHERE u.id = v_uid;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'usuario_sem_email' USING ERRCODE = '22023';
  END IF;
  IF v_confirmado IS NOT NULL THEN
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM public.email_verifications ev WHERE ev.user_id = v_uid AND ev.created_at > now() - interval '60 seconds') THEN
    RAISE EXCEPTION 'aguarde_reenvio' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.email_verifications ev SET expires_at = now()
   WHERE ev.user_id = v_uid AND ev.verified_at IS NULL AND ev.expires_at > now();
  INSERT INTO public.email_verifications (user_id, email, token_hash, expires_at)
  VALUES (
    v_uid, v_email,
    encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
    now() + interval '24 hours'
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$
