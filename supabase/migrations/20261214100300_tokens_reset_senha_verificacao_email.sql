-- ============================================================================
-- Trilha de auditoria do reset de senha e da verificação de e-mail
-- (password_reset_tokens, email_verifications, use_reset_token, is_token_valid).
--
-- Contexto (medido em PROD, 2026-12-09): as duas tabelas e as funções
-- `use_reset_token` / `is_token_valid` existem, têm RLS, mas nada na aplicação
-- as chamava; `use_reset_token`/`is_token_valid` só têm EXECUTE para
-- service_role (migration 20260826050000), então o front não consegue chamá-las
-- direto. O reset de senha continua 100% no Supabase Auth nativo
-- (resetPasswordForEmail + updateUser); o segredo do link é do Auth e NÃO é
-- alterado por este arquivo. Estas RPCs só registram o CICLO DE VIDA
-- (emissão, expiração, uso único, invalidação do anterior) com um marcador
-- opaco já em hash gerado no servidor: nenhum token em claro existe no banco,
-- no front ou em log.
--
-- Superfície nova (todas SECURITY DEFINER, search_path fixo, sem EXECUTE para
-- anon/PUBLIC, só authenticated + service_role):
--   * emitir_token_reset_senha(email, ttl)   admin; registra a emissão quando o
--                                            admin aprova o reset. O trigger
--                                            trg_invalidate_old_tokens invalida
--                                            os anteriores do usuário.
--   * status_token_reset_senha()             usuário em sessão de recuperação;
--                                            usa is_token_valid() no último
--                                            token dele.
--   * consumir_token_reset_senha()           usuário; marca uso via
--                                            use_reset_token() com o IP da
--                                            requisição (uso único).
--   * listar_auditoria_reset_senha(limite)   admin; tela de auditoria.
--   * emitir_verificacao_email()             usuário; registra solicitação de
--                                            verificação (TTL 24 h, reenvio com
--                                            intervalo mínimo de 60 s).
--   * concluir_verificacao_email()           usuário; só marca verified_at se o
--                                            Auth confirma o e-mail
--                                            (auth.users.email_confirmed_at).
--
-- Não há DDL de tabela, coluna, índice nem policy. Sem empresa_id: são dados de
-- segurança da conta (por usuário), fora do escopo multiempresa.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.emitir_token_reset_senha(
  p_user_email text,
  p_ttl_minutos integer DEFAULT 60
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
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

  SELECT u.id INTO v_user_id
    FROM auth.users u
   WHERE lower(u.email) = lower(btrim(p_user_email))
   LIMIT 1;

  -- E-mail sem conta: o Auth também responde sem revelar; nada a registrar.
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
$$;

CREATE OR REPLACE FUNCTION public.status_token_reset_senha()
RETURNS TABLE(valido boolean, usado_em timestamptz, expira_em timestamptz, emitido_em timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tok public.password_reset_tokens%ROWTYPE;
  v_valido boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tok
    FROM public.password_reset_tokens t
   WHERE t.user_id = v_uid
   ORDER BY t.created_at DESC NULLS LAST
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT iv.is_valid INTO v_valido FROM public.is_token_valid(v_tok.token_hash) iv;

  RETURN QUERY SELECT COALESCE(v_valido, false), v_tok.used_at, v_tok.expires_at, v_tok.created_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.consumir_token_reset_senha()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_hash text;
  v_ip inet;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT t.token_hash INTO v_hash
    FROM public.password_reset_tokens t
   WHERE t.user_id = v_uid AND t.used_at IS NULL AND t.expires_at > now()
   ORDER BY t.created_at DESC NULLS LAST
   LIMIT 1;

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
$$;

CREATE OR REPLACE FUNCTION public.listar_auditoria_reset_senha(p_limite integer DEFAULT 100)
RETURNS TABLE(
  id uuid,
  user_email text,
  token_final text,
  emitido_em timestamptz,
  expira_em timestamptz,
  usado_em timestamptz,
  ip_origem text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'acesso_negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT t.id,
         u.email::text,
         right(t.token_hash, 6),
         t.created_at,
         t.expires_at,
         t.used_at,
         host(t.ip_address)
    FROM public.password_reset_tokens t
    LEFT JOIN auth.users u ON u.id = t.user_id
   ORDER BY t.created_at DESC NULLS LAST
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END;
$$;

CREATE OR REPLACE FUNCTION public.emitir_verificacao_email()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmado timestamptz;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT u.email::text, u.email_confirmed_at INTO v_email, v_confirmado
    FROM auth.users u WHERE u.id = v_uid;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'usuario_sem_email' USING ERRCODE = '22023';
  END IF;
  -- E-mail já confirmado no Auth: nada a emitir.
  IF v_confirmado IS NOT NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.email_verifications ev
     WHERE ev.user_id = v_uid AND ev.created_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'aguarde_reenvio' USING ERRCODE = 'P0001';
  END IF;

  -- Uso único / invalidação: solicitações anteriores pendentes deixam de valer.
  UPDATE public.email_verifications ev
     SET expires_at = now()
   WHERE ev.user_id = v_uid AND ev.verified_at IS NULL AND ev.expires_at > now();

  INSERT INTO public.email_verifications (user_id, email, token_hash, expires_at)
  VALUES (
    v_uid,
    v_email,
    encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
    now() + interval '24 hours'
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.concluir_verificacao_email()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmado timestamptz;
  v_atualizadas integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao_autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT u.email::text, u.email_confirmed_at INTO v_email, v_confirmado
    FROM auth.users u WHERE u.id = v_uid;

  -- verified_at só vem da confirmação real do Auth, nunca de um pedido do cliente.
  IF v_email IS NULL OR v_confirmado IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.email_verifications ev
     SET verified_at = v_confirmado
   WHERE ev.user_id = v_uid AND lower(ev.email) = lower(v_email) AND ev.verified_at IS NULL;
  GET DIAGNOSTICS v_atualizadas = ROW_COUNT;

  -- Conta confirmada sem nenhuma solicitação registrada: guarda o fato.
  IF v_atualizadas = 0 AND NOT EXISTS (
    SELECT 1 FROM public.email_verifications ev
     WHERE ev.user_id = v_uid AND lower(ev.email) = lower(v_email) AND ev.verified_at IS NOT NULL
  ) THEN
    INSERT INTO public.email_verifications (user_id, email, token_hash, expires_at, verified_at)
    VALUES (
      v_uid,
      v_email,
      encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex'),
      v_confirmado,
      v_confirmado
    );
    v_atualizadas := 1;
  END IF;

  RETURN v_atualizadas > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.emitir_token_reset_senha(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.status_token_reset_senha() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consumir_token_reset_senha() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.listar_auditoria_reset_senha(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.emitir_verificacao_email() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.concluir_verificacao_email() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.emitir_token_reset_senha(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.status_token_reset_senha() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.consumir_token_reset_senha() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.listar_auditoria_reset_senha(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.emitir_verificacao_email() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.concluir_verificacao_email() TO authenticated, service_role;

COMMIT;
