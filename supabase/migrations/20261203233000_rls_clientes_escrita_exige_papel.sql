-- ============================================================================
-- Etapa 041 (ACH-RLS-01) — escrita em `clientes` passa a exigir papel
-- ----------------------------------------------------------------------------
-- Problema: `clientes_grupo_update` (UPDATE, `empresa_membro_ativo(empresa_id)`
-- em USING e WITH CHECK), `clientes_tenant_update` (UPDATE, `empresa_acessivel`)
-- e `clientes_tenant_delete` (DELETE, `empresa_acessivel`) não pedem papel.
-- Policy PERMISSIVE soma em OR, então essas três anulam a exigência da policy
-- "Operacional+ can manage clientes" (admin/financeiro/operacional, criada em
-- 20260902210000). Resultado: um perfil visualizador altera e apaga cliente.
--
-- Medido em produção antes desta migration (pg_policies, 2026-12-03):
--   Operacional+ can manage clientes | ALL    | has_any_role(...) AND empresa_membro_ativo
--   clientes_grupo_update            | UPDATE | empresa_membro_ativo            <- sem papel
--   clientes_tenant_update           | UPDATE | empresa_acessivel               <- sem papel
--   clientes_tenant_delete           | DELETE | empresa_acessivel               <- sem papel
--   clientes_tenant_insert           | INSERT | empresa_acessivel (WITH CHECK)  <- escrita por papel já coberta: fica (escopo 041 é UPDATE/DELETE)
--
-- Mudança:
--   1) DROP de `clientes_grupo_update` — redundante com a policy por papel para
--      quem tem papel, e nociva para quem não tem.
--   2) `clientes_tenant_update` e `clientes_tenant_delete` recriadas com
--      `has_any_role(admin, financeiro, operacional) AND empresa_membro_ativo(...)`,
--      o mesmo predicado canônico da policy "Operacional+ can manage clientes".
--
-- Não toca: `clientes_tenant_select`, `clientes_grupo_select` (leitura por
-- membro da empresa continua), `clientes_owner_*` (etapa 005),
-- `clientes_tenant_insert` e `clientes_grupo_*` de leitura.
-- ============================================================================

DROP POLICY IF EXISTS clientes_grupo_update ON public.clientes;

DROP POLICY IF EXISTS clientes_tenant_update ON public.clientes;
CREATE POLICY clientes_tenant_update ON public.clientes AS PERMISSIVE FOR UPDATE TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[])
    AND public.empresa_membro_ativo(empresa_id)
  )
  WITH CHECK (
    public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[])
    AND public.empresa_membro_ativo(empresa_id)
  );

DROP POLICY IF EXISTS clientes_tenant_delete ON public.clientes;
CREATE POLICY clientes_tenant_delete ON public.clientes AS PERMISSIVE FOR DELETE TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro', 'operacional']::app_role[])
    AND public.empresa_membro_ativo(empresa_id)
  );