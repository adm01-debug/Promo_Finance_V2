-- Espera após senha errada, contada pelo servidor.
--
-- Quem conta é a função `entrar`, depois de conferir a senha. A contagem é por conta E
-- endereço: errar de um lugar não faz a pessoa esperar em outro. Durante a espera nada é
-- contado, então ela não se renova. O navegador deixa de registrar tentativa.

-- Banco montado do zero cria a coluna como texto; o de produção já é inet.
DO $tipo$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'login_attempts' AND column_name = 'ip_address') = 'text' THEN
    ALTER TABLE public.login_attempts ALTER COLUMN ip_address TYPE inet USING NULLIF(btrim(ip_address), '')::inet;
  END IF;
END
$tipo$;

-- Devolve os segundos de espera (0 = pode tentar).
--   inicio  conta a tentativa ANTES de conferir a senha: várias ao mesmo tempo contam todas
--   errada  senha errada confirmada: só informa a espera que ficou
--   certa   entrou: zera
--   desfaz  a senha não chegou a ser conferida: devolve a tentativa
CREATE OR REPLACE FUNCTION public.tentativa_de_entrada(p_email text, p_ip inet, p_etapa text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_email text := lower(btrim(p_email));
  v public.login_attempts%ROWTYPE;
  v_conta integer;
BEGIN
  IF p_etapa NOT IN ('inicio', 'errada', 'certa', 'desfaz') OR COALESCE(v_email, '') = '' OR p_ip IS NULL THEN
    RAISE EXCEPTION 'tentativa_de_entrada: parâmetros inválidos' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('entrada|' || v_email || '|' || host(p_ip), 0));

  SELECT * INTO v FROM public.login_attempts a
   WHERE a.email = v_email AND a.ip_address = p_ip AND a.counted_as_attempt
   ORDER BY a.last_attempt_at DESC LIMIT 1;

  IF p_etapa = 'inicio' THEN
    IF v.locked_until > now() THEN
      RETURN ceil(extract(epoch FROM v.locked_until - now()));
    END IF;
    IF v.id IS NULL THEN
      INSERT INTO public.login_attempts (email, user_email, ip_address, attempt_count, counted_as_attempt, success)
      VALUES (v_email, v_email, p_ip, 1, true, false);
      RETURN 0;
    END IF;
    v_conta := CASE WHEN v.last_attempt_at > now() - interval '24 hours' THEN v.attempt_count + 1 ELSE 1 END;
    UPDATE public.login_attempts a
       SET attempt_count = v_conta, last_attempt_at = now(), success = false,
           locked_until = CASE
             WHEN v_conta < 3 THEN NULL
             WHEN v_conta = 3 THEN now() + interval '1 minute'
             WHEN v_conta = 4 THEN now() + interval '5 minutes'
             WHEN v_conta = 5 THEN now() + interval '15 minutes'
             WHEN v_conta = 6 THEN now() + interval '30 minutes'
             WHEN v_conta = 7 THEN now() + interval '1 hour'
             ELSE now() + interval '2 hours' END
     WHERE a.id = v.id;
    RETURN 0;
  END IF;

  IF p_etapa = 'certa' THEN
    UPDATE public.login_attempts a SET attempt_count = 0, locked_until = NULL, success = true WHERE a.id = v.id;
  ELSIF p_etapa = 'desfaz' THEN
    UPDATE public.login_attempts a SET attempt_count = GREATEST(a.attempt_count - 1, 0), locked_until = NULL WHERE a.id = v.id;
  ELSIF v.locked_until > now() THEN
    RETURN ceil(extract(epoch FROM v.locked_until - now()));
  END IF;
  RETURN 0;
END;
$function$;
REVOKE ALL ON FUNCTION public.tentativa_de_entrada(text, inet, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tentativa_de_entrada(text, inet, text) TO service_role;

-- O navegador não conta tentativa nem consulta a espera de uma conta.
REVOKE EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_user_locked(text) FROM PUBLIC, anon;
