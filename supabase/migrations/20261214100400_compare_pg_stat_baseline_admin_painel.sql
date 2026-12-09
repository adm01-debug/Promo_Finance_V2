-- Painel de observabilidade do banco (Admin > Telemetria): devolve EXECUTE de
-- compare_pg_stat_baseline(text) ao papel authenticated.
--
-- Por quê: a migration 20260826050000 (E09) revogou EXECUTE de authenticated em
-- 103 funções, incluindo esta. Ela se autoriza por auth.uid(): o WHERE
-- has_role(auth.uid(), 'admin') devolve zero linhas para quem não é admin e
-- também para service_role (auth.uid() nulo) — logo a comparação só funciona
-- chamada pelo navegador do admin, e é o que o painel BaselineQueriesPanel faz.
-- SECURITY DEFINER com search_path fixo; anon e PUBLIC continuam sem acesso.
-- Idempotente.
REVOKE ALL ON FUNCTION public.compare_pg_stat_baseline(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compare_pg_stat_baseline(text) TO authenticated, service_role;
