-- Gate "Runtime RPC privilege matrix" (scripts/security/test-rpc-runtime.ts)
-- reprovava com confirmar_conciliacao respondendo 204 para anon e authenticated.
--
-- Medido em PROD em 2026-12-08 (pg_proc.proacl):
--   {=X/postgres, postgres=X/postgres, authenticated=X/postgres, service_role=X/postgres}
-- O `=X` e o default PUBLIC do CREATE FUNCTION e o X de authenticated voltou:
-- um replay posterior (20260825110000 / 20260831153000) recriou a funcao e
-- DROP+CREATE reseta a ACL, apesar do REVOKE de 20260826050000 estar no ledger.
--
-- Sem chamador: grep por `confirmar_conciliacao(` no repo (fora migrations,
-- types e testes) so encontra docs. O fluxo vivo e `confirmar_conciliacao_manual`
-- (SECURITY DEFINER, executavel apenas por service_role) e ela NAO chama esta
-- funcao. A superficie correta e service_role, o mesmo padrao de
-- 20261211110000_fecha_execute_funcoes_manutencao.sql.
--
-- Toda mudanca nesta lista atualiza ESTE arquivo no mesmo PR.

BEGIN;

REVOKE ALL ON FUNCTION public.confirmar_conciliacao(uuid, uuid, uuid, uuid, uuid, numeric)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirmar_conciliacao(uuid, uuid, uuid, uuid, uuid, numeric)
  TO service_role;

COMMIT;
