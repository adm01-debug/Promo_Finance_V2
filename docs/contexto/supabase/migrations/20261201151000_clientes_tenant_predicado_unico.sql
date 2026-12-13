DROP POLICY IF EXISTS clientes_tenant_select ON public.clientes;

CREATE POLICY clientes_tenant_select ON public.clientes AS PERMISSIVE FOR SELECT TO authenticated USING (public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS clientes_tenant_update ON public.clientes;

CREATE POLICY clientes_tenant_update ON public.clientes AS PERMISSIVE FOR UPDATE TO authenticated USING (public.empresa_acessivel(empresa_id)) WITH CHECK (public.empresa_acessivel(empresa_id));

DROP POLICY IF EXISTS clientes_tenant_delete ON public.clientes;

CREATE POLICY clientes_tenant_delete ON public.clientes AS PERMISSIVE FOR DELETE TO authenticated USING (public.empresa_acessivel(empresa_id));
