-- FIN-17 (restauração): quem cadastra o webhook decide para onde o payload do
-- evento vai, então só admin escreve em n8n_workflow_configs.
--
-- A 20261224000700_fin17_n8n_configs_so_admin (#1309) dividia o timestamp com a
-- fin13, nunca entrou no ledger de produção e saiu da main na #1383 como se
-- fosse duplicata. A policy antiga (admin OU financeiro) continuou valendo.
DROP POLICY IF EXISTS "Admins e managers gerenciam configs n8n" ON public.n8n_workflow_configs;
DROP POLICY IF EXISTS "Somente admin gerencia configs n8n" ON public.n8n_workflow_configs;
CREATE POLICY "Somente admin gerencia configs n8n"
  ON public.n8n_workflow_configs
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

REVOKE ALL ON public.n8n_workflow_configs FROM anon;
