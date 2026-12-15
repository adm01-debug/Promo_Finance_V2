-- ============================================================
-- pgTAP: as 5 funcoes superadas nao voltam, e as sucessoras estao de pe
-- (migration 20261214180000_remove_funcoes_superadas_sem_chamador.sql)
-- ------------------------------------------------------------
-- Guarda de regressao. As cinco foram criadas pela cadeia (003_seed_data,
-- 20260421115922, 20260421125350), removidas a mao em producao e nunca
-- derrubadas pelo repositorio -- o que fazia todo banco reconstruido nascer
-- com duas superficies que a producao ja havia fechado:
--   registrar_tentativa_sso  SECURITY DEFINER com EXECUTE para anon, insert
--                            arbitrario em sso_login_attempts, sem guarda;
--   has_role_in_empresa      SECURITY DEFINER sem REVOKE (EXECUTE em PUBLIC),
--                            le user_empresas ignorando RLS.
-- Se alguem recriar qualquer uma delas, este teste reprova e aponta a
-- sucessora. Por isso ele checa os dois lados: ausencia das velhas E presenca
-- das novas -- um teste que so cobra ausencia passaria num banco vazio.
--
-- Tudo roda dentro de BEGIN/ROLLBACK.
--   psql "$DATABASE_URL" -f supabase/tests/sql/funcoes_superadas_removidas.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(9);

-- A checagem e por NOME, nao por assinatura: `hasnt_function` exige a lista de
-- tipos, e quem recriasse a funcao com outra assinatura passaria pela guarda.
-- `ok()` sobre o catalogo pega qualquer sobrecarga, e e o vocabulario que o
-- repositorio mais usa nos testes SQL.

CREATE OR REPLACE FUNCTION pg_temp.existe(p_nome text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.prokind = 'f' AND p.proname = p_nome
  );
$$;

-- 1-5. Nenhuma das superadas existe, em nenhuma assinatura.
SELECT ok(NOT pg_temp.existe('registrar_tentativa_sso'),
  'registrar_tentativa_sso removida: era SECURITY DEFINER com EXECUTE para anon e insert arbitrario em sso_login_attempts; sucessora e log_sso_onboarding_event, com whitelist de event_type');
SELECT ok(NOT pg_temp.existe('has_role_in_empresa'),
  'has_role_in_empresa removida: era SECURITY DEFINER sem REVOKE, lendo user_empresas sem RLS; sucessora e has_role(uid, papel) AND empresa_acessivel(empresa_id)');
SELECT ok(NOT pg_temp.existe('get_dashboard_stats'),
  'get_dashboard_stats removida: filtrava so por user_id, do tempo de usuario unico; sucessoras sao totais_contas_pagar/receber, somadas no banco e por empresa');
SELECT ok(NOT pg_temp.existe('mark_conta_pagar_as_paid'),
  'mark_conta_pagar_as_paid removida: escrevia status=pago direto; o fluxo vivo passa pelos gatilhos de alcada e de parcela liberada (RN-34)');
SELECT ok(NOT pg_temp.existe('mark_conta_receber_as_received'),
  'mark_conta_receber_as_received removida: mesmo caso, o fluxo vivo e useContasReceber');

-- 6-9. As sucessoras precisam estar de pe, senao a remocao seria perda.
SELECT ok(pg_temp.existe('user_role_in_empresa'),
  'user_role_in_empresa de pe (papel do usuario na empresa)');
SELECT ok(pg_temp.existe('log_sso_onboarding_event'),
  'log_sso_onboarding_event de pe (auditoria de SSO com whitelist de event_type)');
SELECT ok(pg_temp.existe('empresa_acessivel'),
  'empresa_acessivel de pe (isolamento multiempresa das policies)');
SELECT ok(pg_temp.existe('totais_contas_pagar'),
  'totais_contas_pagar de pe (soma no banco, sem o teto de 1000 linhas)');

SELECT * FROM finish();
ROLLBACK;
