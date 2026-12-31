-- A policy lia user_roles direto, sem is_active nem expires_at: um admin
-- desativado ou vencido ainda criava token SCIM e, pelo scim-server (service
-- role), religava o próprio papel. has_role aplica a validade do papel.
-- Segue sem recorte por empresa, como triado em 16_isolamento_empresa.sql.
DROP POLICY IF EXISTS "Admins manage scim_tokens" ON public.scim_tokens;
CREATE POLICY "Admins manage scim_tokens"
  ON public.scim_tokens
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
