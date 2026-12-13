-- Gate #26 / AGENTS.md secao 4: toda view publica precisa de security_invoker = true.
--
-- A view nasceu em 20261217110000_evento_fila_saude.sql sem a opcao, entao ela
-- executa com os privilegios do dono (postgres) e ignora a RLS de quem consulta.
-- Hoje so service_role tem SELECT nela, mas o gate de baseline reprova e qualquer
-- GRANT futuro passaria a vazar fila de eventos de outra empresa.
--
-- Evidencia: pg_class.reloptions = NULL para public.evento_fila_saude em producao
-- (consulta de 2026-12-13), contra `security_invoker=true` nas outras 18 views.
alter view public.evento_fila_saude set (security_invoker = true);
