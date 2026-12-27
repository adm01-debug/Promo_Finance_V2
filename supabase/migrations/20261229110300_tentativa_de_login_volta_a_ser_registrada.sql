-- Registro da tentativa de login: o endereço é gravado no tipo da coluna (inet).
-- A função convertia o endereço para texto e parava em erro, então nenhuma tentativa era
-- contada. As regras de contagem e de espera não mudam.

-- Banco montado do zero cria a coluna como texto; o de produção já é inet.
DO $tipo$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'login_attempts' AND column_name = 'ip_address') = 'text' THEN
    ALTER TABLE public.login_attempts ALTER COLUMN ip_address TYPE inet USING NULLIF(btrim(ip_address), '')::inet;
  END IF;
END
$tipo$;

CREATE OR REPLACE FUNCTION public.r2top5_registra_tentativa_falha(p_email text, p_ip_address inet DEFAULT NULL::inet, p_user_agent text DEFAULT NULL::text)
 RETURNS TABLE(bloqueado boolean, tentativas integer, motivo text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(btrim(p_email));
  v_registro public.login_attempts%ROWTYPE;
  v_conta integer;
  v_duracao interval;
  v_motivo text;
  v_suspeito boolean := false;
BEGIN
  IF (
    SELECT count(*) FROM public.login_attempts la
     WHERE la.created_at > now() - interval '1 minute'
       AND (
         (p_ip_address IS NOT NULL AND la.ip_address = p_ip_address)
         OR (p_ip_address IS NULL AND la.ip_address IS NULL AND lower(la.email) = v_email)
       )
  ) >= 120 THEN
    RAISE EXCEPTION 'r2top5_registra_tentativa_falha: limite de requisicoes'
      USING ERRCODE = '54000';
  END IF;

  IF p_ip_address IS NOT NULL THEN
    SELECT count(DISTINCT email) > 5 INTO v_suspeito
    FROM public.login_attempts
    WHERE ip_address = p_ip_address
      AND created_at > now() - interval '10 minutes';
  END IF;

  INSERT INTO public.login_attempts
    (email, user_email, ip_address, user_agent, success, blocked_reason,
     is_suspicious, counted_as_attempt)
  VALUES (v_email, v_email, p_ip_address, p_user_agent, false, 'senha incorreta',
          v_suspeito, false);

  SELECT * INTO v_registro
  FROM public.login_attempts
  WHERE lower(email) = v_email
    AND counted_as_attempt
    AND last_attempt_at > now() - interval '24 hours'
  ORDER BY last_attempt_at DESC
  LIMIT 1;

  IF v_registro.id IS NULL THEN
    INSERT INTO public.login_attempts
      (email, user_email, ip_address, user_agent, attempt_count, is_suspicious,
       counted_as_attempt, success)
    VALUES (v_email, v_email, p_ip_address, p_user_agent, 1, v_suspeito, true, false);
    RETURN QUERY SELECT false, 1, NULL::text;
    RETURN;
  END IF;

  v_conta := v_registro.attempt_count + 1;

  UPDATE public.login_attempts
  SET attempt_count = v_conta,
      last_attempt_at = now(),
      ip_address = COALESCE(p_ip_address, ip_address),
      user_agent = COALESCE(p_user_agent, user_agent),
      is_suspicious = v_suspeito OR is_suspicious
  WHERE id = v_registro.id;

  IF v_conta < 3 THEN
    RETURN QUERY SELECT false, v_conta, NULL::text;
    RETURN;
  END IF;

  v_duracao := CASE
    WHEN v_conta = 3 THEN interval '1 minute'
    WHEN v_conta = 4 THEN interval '5 minutes'
    WHEN v_conta = 5 THEN interval '15 minutes'
    WHEN v_conta = 6 THEN interval '30 minutes'
    WHEN v_conta = 7 THEN interval '1 hour'
    ELSE interval '2 hours'
  END;
  v_motivo := CASE
    WHEN v_conta = 3 THEN 'Múltiplas tentativas incorretas'
    WHEN v_conta = 4 THEN 'Tentativas persistentes'
    WHEN v_conta = 5 THEN 'Possível ataque de força bruta'
    WHEN v_conta = 6 THEN 'Ataque de força bruta detectado'
    WHEN v_conta = 7 THEN 'Ataque persistente'
    ELSE 'Conta sob ataque - bloqueio estendido'
  END;

  IF v_suspeito OR v_registro.is_suspicious THEN
    v_duracao := v_duracao * 2;
    v_motivo := v_motivo || ' (atividade suspeita)';
  END IF;

  UPDATE public.login_attempts
  SET locked_until = now() + v_duracao,
      block_reason = v_motivo
  WHERE id = v_registro.id;

  RETURN QUERY SELECT true, v_conta, v_motivo;
END;
$function$;
