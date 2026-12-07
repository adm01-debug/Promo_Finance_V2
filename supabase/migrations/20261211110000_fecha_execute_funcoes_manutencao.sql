-- Etapa 037 — declara o REVOKE EXECUTE que producao ja aplicou fora do
-- versionamento (ACH-RLS-03 / ACH-RLS-04).
--
-- Medido em producao em 2026-12-06 (pg_proc.proacl + has_function_privilege):
-- as assinaturas abaixo estao TODAS com auth_exec=false e anon_exec=false e
-- proacl = {postgres=X/postgres,service_role=X/postgres}. Nenhuma delas pode
-- ser reaberta pelo replay: sem este arquivo a proxima reconstrucao do banco
-- volta ao default PUBLIC EXECUTE do CREATE FUNCTION.
--
-- Toda mudanca nesta lista atualiza ESTE arquivo no mesmo PR.
--
-- 1  gerar_alertas_vencimento()
-- 2  confirmar_envio_cobranca(uuid, text, text, boolean, text)
-- 3  increment_failed_attempts(text)
-- 4  cnpja_check_rate_limit(uuid, integer, integer)
-- 5  claim_silenciamentos_digest(integer, integer)
-- 6  close_stale_integrity_alerts(timestamp with time zone, text[], interval)
-- 7  escalate_stale_integrity_alerts(interval)
-- 8  get_lockout_details(text)
-- 9  close_stale_integrity_alerts()            -- sobrecarga legada orfa
-- 10 escalate_stale_integrity_alerts()         -- sobrecarga legada orfa
--
-- As assinaturas 9 e 10 nao existem em nenhuma migration (so em producao),
-- nao estao no repositorio de tipos e nao tem chamador: grep por
-- `close_stale_integrity_alerts()` / `escalate_stale_integrity_alerts()` no
-- repo e `cron.job` nao retorna nada. As versoes vigentes sao 6 e 7. Ficam
-- em DO porque DROP nao e idempotente em replay quando a sobrecarga nao existe.
--
-- Cuidado (nao tocar): has_role, has_any_role, empresa_acessivel e
-- empresa_membro_ativo alimentam as policies vivas — revogar derruba o app.
-- As funcoes das etapas 045-048 seguem abertas de proposito.

BEGIN;

REVOKE ALL ON FUNCTION public.gerar_alertas_vencimento() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_alertas_vencimento() TO service_role;

REVOKE ALL ON FUNCTION public.confirmar_envio_cobranca(uuid, text, text, boolean, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirmar_envio_cobranca(uuid, text, text, boolean, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.increment_failed_attempts(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_failed_attempts(text) TO service_role;

REVOKE ALL ON FUNCTION public.cnpja_check_rate_limit(uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cnpja_check_rate_limit(uuid, integer, integer) TO service_role;

REVOKE ALL ON FUNCTION public.claim_silenciamentos_digest(integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_silenciamentos_digest(integer, integer) TO service_role;

REVOKE ALL ON FUNCTION public.close_stale_integrity_alerts(timestamptz, text[], interval)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_stale_integrity_alerts(timestamptz, text[], interval)
  TO service_role;

REVOKE ALL ON FUNCTION public.escalate_stale_integrity_alerts(interval)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.escalate_stale_integrity_alerts(interval) TO service_role;

REVOKE ALL ON FUNCTION public.get_lockout_details(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_lockout_details(text) TO service_role;

-- Sobrecargas legadas sem parametro: so existem em producao. Revoga para nao
-- depender do DROP (que quebraria o replay onde elas nao existem).
DO $do$
DECLARE
  v_assinatura text;
BEGIN
  FOREACH v_assinatura IN ARRAY ARRAY[
    'public.close_stale_integrity_alerts()',
    'public.escalate_stale_integrity_alerts()'
  ]
  LOOP
    IF to_regprocedure(v_assinatura) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_assinatura);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_assinatura);
    END IF;
  END LOOP;
END
$do$;

COMMIT;
