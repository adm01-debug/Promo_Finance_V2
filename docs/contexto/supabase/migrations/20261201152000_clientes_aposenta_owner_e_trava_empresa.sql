DROP POLICY IF EXISTS clientes_owner_select ON public.clientes;

DROP POLICY IF EXISTS clientes_owner_update ON public.clientes;

DROP POLICY IF EXISTS clientes_owner_delete ON public.clientes;

ALTER TABLE public.clientes ALTER COLUMN empresa_id SET NOT NULL;
