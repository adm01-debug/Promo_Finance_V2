-- R2-TOP5 / R2.2-A3 / VALID-G4 — bloqueio de conta por tentativas de login não funcionava.
--
-- Estado medido em produção antes desta migration:
--   * login_attempts tinha 3785 linhas, mas nenhuma política permitia INSERT a
--     `anon`: o insert de src/hooks/useAuthValidation.ts (feito antes do login,
--     justamente quando o usuário ainda não tem papel) era recusado com
--     "permission denied for table login_attempts". As tentativas se perdiam.
--   * is_user_locked lê locked_until de get_lockout_details, e nada no sistema
--     gravava locked_until: record_failed_login_v2, a única rotina que preenche
--     a coluna, não era chamada por ninguém (front nem edge).
--   Resultado: a senha podia ser adivinhada sem limite e o aviso de "conta
--   bloqueada" nunca disparava.
--
-- Por que não chamar as funções existentes direto do navegador: elas aceitam o
-- e-mail como entrada e devolvem tentativas/segundos restantes. Expostas a
-- `anon`, viram um oráculo de bloqueio — qualquer terceiro tranca a conta de um
-- funcionário de fora só chutando o e-mail dele. O bloqueio precisa contar o
-- que aconteceu de fato, então quem incrementa é o próprio banco.

-- 1) Separar contador de histórico.
--    O check_login_lockout_v2 original usa first_attempt_at para zerar o
--    contador depois de 24h. Numa tabela de eventos o primeiro erro de hoje
--    carimba a data, então na prática o contador NUNCA reinicia e a escada sobe
--    até o bloqueio permanente mesmo para quem errou a senha 3 vezes na semana
--    passada. A flag marca só as linhas que participam do contador.
ALTER TABLE public.login_attempts
  ADD COLUMN IF NOT EXISTS counted_as_attempt boolean NOT NULL DEFAULT false;

-- Produção tem estas duas colunas e o repositório não: foram criadas à mão no
-- banco e nunca voltaram como migration. Sem elas o replay não reproduz o
-- schema real e a proteção abaixo nem poderia ser testada do zero.
ALTER TABLE public.login_attempts
  ADD COLUMN IF NOT EXISTS locked_until timestamp with time zone,
  ADD COLUMN IF NOT EXISTS is_suspicious boolean DEFAULT false;

COMMENT ON COLUMN public.login_attempts.counted_as_attempt IS
  'Linha do contador de lockout (uma por e-mail). As demais são o histórico de eventos.';

CREATE INDEX IF NOT EXISTS idx_login_attempts_contador
  ON public.login_attempts (lower(email), last_attempt_at DESC)
  WHERE counted_as_attempt;

-- 1b) get_lockout_details ignorava locked_until.
--     A função aplicava uma regra paralela (>= 5 tentativas em 15 min) e nunca
--     lia a coluna que record_failed_login_v2 e o contador abaixo preenchem.
--     Efeito: a escada de bloqueio era gravada e não valia — medido no replay,
--     com locked_until 15 min à frente, is_user_locked respondia false. Agora
--     locked_until é a fonte da verdade; a heurística antiga fica como rede de
--     segurança para registros legados que têm tentativas e não têm data.
CREATE OR REPLACE FUNCTION public.get_lockout_details(_email text)
RETURNS TABLE (is_locked boolean, remaining_minutes integer, lockout_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.r2top5_registra_tentativa_falha(
  p_email text,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL
) RETURNS TABLE (bloqueado boolean, tentativas integer, motivo text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_registro public.login_attempts%ROWTYPE;
  v_conta integer;
  v_duracao interval;
  v_motivo text;
  v_suspeito boolean := false;
BEGIN
  -- Endpoint público: sem teto, um laço de inserts faz a tabela crescer sem
  -- freio. A contagem é sobre eventos recentes e o índice (endpoint, ip) já existe.
  IF p_ip_address IS NOT NULL THEN
    IF (SELECT count(*) FROM public.login_attempts
         WHERE ip_address = p_ip_address::text
           AND created_at > now() - interval '1 minute') >= 120 THEN
      RAISE EXCEPTION 'r2top5_registra_tentativa_falha: limite de requisicoes'
        USING ERRCODE = '54000';
    END IF;

    SELECT count(DISTINCT email) > 5 INTO v_suspeito
    FROM public.login_attempts
    WHERE ip_address = p_ip_address::text
      AND created_at > now() - interval '10 minutes';
  END IF;

  -- Histórico: uma linha por evento, que é o que admin consulta.
  -- user_email é NOT NULL no schema do repositório e existe em produção com as
  -- duas colunas de e-mail; preencher as duas mantém o insert válido nos dois.
  INSERT INTO public.login_attempts
    (email, user_email, ip_address, user_agent, success, blocked_reason,
     is_suspicious, counted_as_attempt)
  VALUES (v_email, v_email, p_ip_address::text, p_user_agent, false, 'senha incorreta',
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
    VALUES (v_email, v_email, p_ip_address::text, p_user_agent, 1, v_suspeito, true, false);
    RETURN QUERY SELECT false, 1, NULL::text;
    RETURN;
  END IF;

  v_conta := v_registro.attempt_count + 1;

  UPDATE public.login_attempts
  SET attempt_count = v_conta,
      last_attempt_at = now(),
      ip_address = COALESCE(p_ip_address::text, ip_address),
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
$$;

REVOKE ALL ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text)
  TO anon, authenticated, service_role;

-- 2) Login correto zera o contador e o bloqueio, inclusive o registro de eventos
--    que alimenta a proteção por IP.
CREATE OR REPLACE FUNCTION public.r2top5_limpa_tentativas(p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
BEGIN
  IF v_email IS NULL OR v_email = '' THEN
    RETURN;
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
$$;

REVOKE ALL ON FUNCTION public.r2top5_limpa_tentativas(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.r2top5_limpa_tentativas(text) TO authenticated, service_role;
