-- 20261201160000_log_sso_onboarding_event_guarda_email.sql
--
-- SUPERSEDIDA por supabase/migrations/20261204150000_log_sso_onboarding_event_exige_email_do_chamador.sql,
-- que traz a versao aplicada em producao em 2026-12-04 (etapa 045). Esta migration
-- fica no historico porque a #707 foi aberta primeiro; o `CREATE OR REPLACE` da
-- 20261204150000 roda depois e vence. Diferenca entre as duas: a de 2026-12-04
-- tambem REVOGA o EXECUTE de PUBLIC e re-concede a authenticated/service_role, e
-- acrescenta `context.caller_scope = 'no_session'` quando nao ha sessao.
--
-- Adiciona guarda de escopo em `public.log_sso_onboarding_event`.
-- Etapa 045 de docs/qa/04-PLANO.md (ACH-RLS-04).
--
-- A função é SECURITY DEFINER com EXECUTE para `authenticated` e gravava
-- `sso_login_attempts` com o `_email` recebido, sem qualquer conferência: um
-- usuário logado podia registrar evento de onboarding/SLO em nome de outro
-- e-mail. Medido em produção em 2026-12-01:
--   prosecdef = true | proacl = {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
--   corpo: apenas INSERT INTO public.sso_login_attempts (...) e SET search_path
-- Nenhum `auth.email()`/`auth.uid()` no corpo, nenhuma guarda.
--
-- A guarda é textual: com JWT de usuário só grava quando `lower(btrim(_email))`
-- é igual ao e-mail do próprio token. `auth.email()` é NULL fora de contexto
-- JWT (service_role, migrations, backfill administrativo) — nesse caso o
-- registro continua passando, que é o fluxo de auditoria do servidor. Não
-- copiamos o `v_caller IS NULL OR ...` de `reset_failed_attempts`, que
-- bloquearia esse fluxo.
--
-- A assinatura NÃO muda (mesmos 7 parâmetros, mesmos defaults, RETURNS void),
-- então os dois chamadores atuais seguem funcionando sem edição:
--   src/hooks/useSsoOnboardingAudit.ts:59  (envia `email ?? ''`)
--   src/lib/sso-slo-audit.ts:71            (envia `email ?? ''`)
-- Quando `email` é nulo o front envia string vazia; com JWT de usuário isso
-- passa a ser recusado com 42501 em vez de gravar linha com e-mail vazio.
-- Nenhum GRANT/REVOKE é alterado: `authenticated` e `service_role` continuam
-- com EXECUTE.
--
-- ATENCAO (30/12/2026): o corpo abaixo reproduz EXATAMENTE a versao que esta no
-- ar, inclusive a marca `context.caller_scope = 'no_session'` gravada quando nao
-- ha sessao (cron e Edge Function). Sem ela, o registro perde a informacao de
-- que veio de rotina sem sessao. Conferido com `pg_get_functiondef` em producao.
--
-- Reverter: reaplicar o corpo anterior (só o INSERT, sem o bloco IF), com o
-- mesmo cabeçalho de função.

CREATE OR REPLACE FUNCTION public.log_sso_onboarding_event(
  _email text,
  _event_type text,
  _provider_id text DEFAULT NULL::text,
  _context jsonb DEFAULT '{}'::jsonb,
  _success boolean DEFAULT true,
  _error_code text DEFAULT NULL::text,
  _error_message text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_caller text := lower(btrim(auth.email()));
  v_context jsonb := coalesce(_context, '{}'::jsonb);
BEGIN
  IF v_caller IS NULL OR v_caller = '' THEN
    -- cron e Edge Function gravam sem sessão: não há e-mail a comparar.
    v_context := v_context || jsonb_build_object('caller_scope', 'no_session');
  ELSIF lower(btrim(_email)) <> v_caller THEN
    RAISE EXCEPTION 'Acesso negado: so pode registrar evento do proprio e-mail'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sso_login_attempts (
    email,
    event_type,
    provider_id,
    context,
    success,
    error_code,
    error_message
  ) VALUES (
    _email,
    _event_type,
    _provider_id,
    v_context,
    _success,
    _error_code,
    _error_message
  );
END;
$function$;
