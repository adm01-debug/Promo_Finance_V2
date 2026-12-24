-- 20261224002000_seg_fecha_rpcs_expostas.sql
-- Fecha as funções RPC que hoje qualquer um executa. Estado medido em produção
-- antes de escrever (pg_proc.proacl, projeto bwwbeyolnnzppeuhgkcd):
--   processar_fila_cobrancas(integer)         {postgres,authenticated,service_role}
--   saldo_aberto_titulo(uuid,uuid)            {=X (PUBLIC),postgres,authenticated,service_role}
--   is_user_locked(text)                      {=X (PUBLIC),postgres,authenticated,service_role,anon}
--   r2top5_limpa_tentativas(text)             {postgres,service_role,authenticated}
--   r2top5_registra_tentativa_falha(...)      {postgres,service_role,anon,authenticated}
--
-- O que muda, caso a caso (quem chama foi conferido no código, não suposto):
--   1. processar_fila_cobrancas: rotina de fila, sem filtro por empresa; o único
--      chamador é supabase/functions/processar-fila-cobrancas/index.ts, que usa o
--      client de SERVICE_ROLE_KEY (_shared/auth-guard.ts). Qualquer logado — de
--      outra empresa, papel visualizador — reservava itens da fila. REVOKE de
--      anon/authenticated/PUBLIC; fica só service_role.
--   2. saldo_aberto_titulo: EXECUTE para PUBLIC e sem amarração à empresa do
--      título. Nenhuma tela chama; o único chamador é confirmar_conciliacao_manual
--      (SECURITY DEFINER, service_role, que já valida user_empresas e a empresa do
--      título antes). REVOKE de PUBLIC/anon + guarda de empresa_acessivel no corpo.
--   3. is_user_locked: o login chama como anon antes de autenticar
--      (src/pages/Auth.hooks.ts:214), então anon fica; some só o EXECUTE de PUBLIC.
--   4. r2top5_limpa_tentativas: qualquer logado destravava conta alheia passando o
--      e-mail do colega. Ganha a mesma guarda de public.reset_failed_attempts —
--      auth.email() do chamador tem de ser o e-mail do parâmetro. O front chama
--      com o e-mail do próprio usuário recém-logado (src/hooks/useAuthValidation.ts:117).
--   5. r2top5_registra_tentativa_falha: o teto de 120 req/min estava dentro de
--      "IF p_ip_address IS NOT NULL", logo chamada com p_ip_address NULL não tinha
--      teto nenhum. O teto passa a valer sempre. A contagem de tentativas e o
--      escalonamento de bloqueio continuam iguais.
--
-- Idempotente: só REVOKE/GRANT e CREATE OR REPLACE — roda de novo e no replay do
-- zero sem erro.

-- 1. Fila de cobranças: rotina de backend, nunca cliente.
REVOKE EXECUTE ON FUNCTION public.processar_fila_cobrancas(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_fila_cobrancas(integer) TO service_role;

-- 2. Saldo em aberto: passa a exigir que o título seja de empresa acessível ao
-- usuário logado. Com auth.uid() nulo (service_role/cron) a guarda não se aplica:
-- é o caminho de confirmar_conciliacao_manual, que valida a empresa antes.
CREATE OR REPLACE FUNCTION public.saldo_aberto_titulo(
  p_conta_pagar_id uuid DEFAULT NULL::uuid,
  p_conta_receber_id uuid DEFAULT NULL::uuid
)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_empresa uuid;
  v_saldo numeric;
BEGIN
  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.empresa_id INTO v_empresa
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;
  ELSIF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.empresa_id INTO v_empresa
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;
  ELSE
    RETURN 0;
  END IF;

  IF (SELECT auth.uid()) IS NOT NULL AND NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'permission denied: titulo fora das empresas do usuario'
      USING ERRCODE = '42501';
  END IF;

  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT COALESCE((SELECT cp.valor FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id), 0)
         - COALESCE((
             SELECT sum(m.valor) FROM public.movimentacoes m
              WHERE m.conta_pagar_id = p_conta_pagar_id
                AND m.deleted_at IS NULL
           ), 0)
      INTO v_saldo;
  ELSE
    SELECT COALESCE((SELECT cr.valor FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id), 0)
         - COALESCE((
             SELECT sum(m.valor) FROM public.movimentacoes m
              WHERE m.conta_receber_id = p_conta_receber_id
                AND m.deleted_at IS NULL
           ), 0)
      INTO v_saldo;
  END IF;

  RETURN COALESCE(v_saldo, 0);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.saldo_aberto_titulo(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.saldo_aberto_titulo(uuid, uuid) TO authenticated, service_role;

-- 3. Lockout pré-login: anon continua, PUBLIC sai.
REVOKE EXECUTE ON FUNCTION public.is_user_locked(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_user_locked(text) TO anon, authenticated, service_role;

-- 4. Limpeza de tentativas: só o dono do e-mail destrava a própria conta.
CREATE OR REPLACE FUNCTION public.r2top5_limpa_tentativas(p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(btrim(p_email));
  v_caller text := lower(btrim(auth.email()));
BEGIN
  IF v_email IS NULL OR v_email = '' THEN
    RETURN;
  END IF;

  -- Mesma guarda de public.reset_failed_attempts: auth.email() é nulo fora de
  -- contexto JWT (service_role, postgres direto) e aí também bloqueia.
  IF v_caller IS NULL OR v_caller <> v_email THEN
    RAISE EXCEPTION 'permission denied: can only clear own login attempts'
      USING ERRCODE = '42501';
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
$function$;

REVOKE EXECUTE ON FUNCTION public.r2top5_limpa_tentativas(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.r2top5_limpa_tentativas(text) TO authenticated, service_role;

-- 5. Registro de tentativa falha: endpoint público por desenho (anon, pré-login).
-- Única mudança: o teto de requisições sai de dentro do IF e passa a valer também
-- quando p_ip_address é NULL.
CREATE OR REPLACE FUNCTION public.r2top5_registra_tentativa_falha(
  p_email text,
  p_ip_address inet DEFAULT NULL::inet,
  p_user_agent text DEFAULT NULL::text
)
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
  -- Endpoint público: sem teto, um laço de inserts faz a tabela crescer sem
  -- freio. Com IP, conta por IP; sem IP, conta as linhas sem IP do mesmo
  -- e-mail, para que a conta alvo não possa ser martelada sem limite só
  -- omitindo o endereço. A janela de 1 minuto é coberta por
  -- idx_login_attempts_created_at (não há índice por ip_address).
  IF (
    SELECT count(*) FROM public.login_attempts la
     WHERE la.created_at > now() - interval '1 minute'
       AND (
         (p_ip_address IS NOT NULL AND la.ip_address = p_ip_address::text)
         OR (p_ip_address IS NULL AND la.ip_address IS NULL AND lower(la.email) = v_email)
       )
  ) >= 120 THEN
    RAISE EXCEPTION 'r2top5_registra_tentativa_falha: limite de requisicoes'
      USING ERRCODE = '54000';
  END IF;

  IF p_ip_address IS NOT NULL THEN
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
$function$;

REVOKE EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.r2top5_registra_tentativa_falha(text, inet, text)
  TO anon, authenticated, service_role;
