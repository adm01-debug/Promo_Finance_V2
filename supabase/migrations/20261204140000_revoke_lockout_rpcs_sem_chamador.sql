-- 20261204140000_revoke_lockout_rpcs_sem_chamador.sql
-- Etapa 048 do plano de QA: RPCs pre-login de lockout sem chamador de produto.
--
-- PROBLEMA: `check_login_lockout(p_email text)` e
-- `check_login_lockout_v2(p_email text, p_ip_address inet)` são SECURITY DEFINER,
-- consultam `login_attempts`/`blocked_ips` ignorando RLS e têm EXECUTE para
-- `authenticated` (`{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}`),
-- sem qualquer guarda: qualquer usuário logado descobre, para um e-mail
-- arbitrário, se a conta está bloqueada, há quanto tempo e quantas tentativas
-- houve. Servem de oráculo de existência de usuário.
--
-- DECISÃO: nenhum código de produto chama as duas. O único consumidor é
-- `is_user_locked`, que chama `get_lockout_details` (não estas). O fluxo de
-- login do app usa `is_user_locked` (src/pages/Auth.hooks.ts) e continua
-- intocado. Revogar o EXECUTE de `authenticated` fecha metade do ACH-RLS-04 sem
-- alterar nada da experiência de login.
--
-- NÃO REVOGADO AQUI (decisão de negócio pendente, registrada em
-- docs/qa/05-PROGRESSO.md na etapa 048): `is_user_locked` e
-- `resolve_sso_providers_for_domain` continuam anônimas por desenho pre-login;
-- resposta uniforme contra enumeração é decisão do dono.
--
-- Reverter: GRANT EXECUTE ON FUNCTION public.check_login_lockout(text) TO authenticated;
--           GRANT EXECUTE ON FUNCTION public.check_login_lockout_v2(text, inet) TO authenticated;

DO $$
BEGIN
  IF to_regprocedure('public.check_login_lockout(text)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.check_login_lockout(text) FROM PUBLIC, anon, authenticated';
  END IF;

  IF to_regprocedure('public.check_login_lockout_v2(text, inet)') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.check_login_lockout_v2(text, inet) FROM PUBLIC, anon, authenticated';
  END IF;
END
$$;