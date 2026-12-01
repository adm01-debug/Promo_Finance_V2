-- As três policies `clientes_tenant_*` de leitura e escrita passam a usar o
-- predicado canônico. Etapa 004 de docs/qa/04-PLANO.md (achado ACH-DB-02).
--
-- Estado medido em produção em 2026-12-01, antes desta migration:
--   clientes_tenant_select  USING ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
--   clientes_tenant_update  USING / WITH CHECK (idem)
--   clientes_tenant_delete  USING (idem)
-- O escape `empresa_id IS NULL` entrega o cliente sem empresa a QUALQUER
-- usuário autenticado -- ler, alterar e apagar --, porque policy PERMISSIVE
-- soma em OR e basta uma aceitar. A etapa 003 fechou os dois caminhos de
-- INSERT; esta fecha os de leitura e escrita.
--
-- `empresa_acessivel(empresa_id)` dispensa o `empresa_id IS NOT NULL AND` na
-- frente: o corpo da função já começa com `SELECT _empresa_id IS NOT NULL AND
-- EXISTS (...)` e `empresa_acessivel(NULL)` devolve false (medido).
--
-- `clientes_grupo_select`, `clientes_grupo_update` e `Operacional+ can manage
-- clientes` ficam como estão: são as policies rigorosas, viram redundantes e
-- não erradas. `clientes_grupo_update` exigir papel é a etapa 041.
--
-- Nenhuma linha é alterada e nenhuma policy é removida: as três são recriadas
-- com o mesmo nome, mesmo `cmd` e mesmo `roles`, dentro de um DO block
-- (transação única) para não existir instante sem policy na tabela. A contagem
-- de policies de `clientes` segue 11, igual ao baseline do Gate #26.

DO $mig$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS clientes_tenant_select ON public.clientes';
  EXECUTE 'CREATE POLICY clientes_tenant_select ON public.clientes AS PERMISSIVE FOR SELECT TO authenticated USING (public.empresa_acessivel(empresa_id))';
  EXECUTE 'DROP POLICY IF EXISTS clientes_tenant_update ON public.clientes';
  EXECUTE 'CREATE POLICY clientes_tenant_update ON public.clientes AS PERMISSIVE FOR UPDATE TO authenticated USING (public.empresa_acessivel(empresa_id)) WITH CHECK (public.empresa_acessivel(empresa_id))';
  EXECUTE 'DROP POLICY IF EXISTS clientes_tenant_delete ON public.clientes';
  EXECUTE 'CREATE POLICY clientes_tenant_delete ON public.clientes AS PERMISSIVE FOR DELETE TO authenticated USING (public.empresa_acessivel(empresa_id))';
END
$mig$;
