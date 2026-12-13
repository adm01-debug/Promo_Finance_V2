CREATE OR REPLACE FUNCTION public.status_token_reset_senha()
 RETURNS TABLE(valido boolean, usado_em timestamp with time zone, expira_em timestamp with time zone, emitido_em timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tok public.password_reset_tokens%ROWTYPE;
  v_valido boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_tok FROM public.password_reset_tokens t WHERE t.user_id = v_uid ORDER BY t.created_at DESC NULLS LAST LIMIT 1;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  SELECT iv.is_valid INTO v_valido FROM public.is_token_valid(v_tok.token_hash) iv;
  RETURN QUERY SELECT COALESCE(v_valido, false), v_tok.used_at, v_tok.expires_at, v_tok.created_at;
END;
$function$
