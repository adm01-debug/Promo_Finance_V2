-- FIN-17: quem cadastra o webhook decide para onde o payload do evento vai.
-- O papel `manager` saiu da policy: só admin configura destino de automação.
-- A validação do destino em si (allowlist de host) vive no n8n-dispatch.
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
