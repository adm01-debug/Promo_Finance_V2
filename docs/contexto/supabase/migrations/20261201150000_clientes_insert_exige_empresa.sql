DROP POLICY IF EXISTS clientes_tenant_insert ON public.clientes;

CREATE POLICY clientes_tenant_insert ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS clientes_owner_insert ON public.clientes;

CREATE POLICY clientes_owner_insert ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((SELECT auth.uid()) = user_id) AND public.empresa_acessivel(empresa_id));
