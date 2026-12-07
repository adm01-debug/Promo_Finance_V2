-- Escopo por empresa nas policies de bling_sync_logs e overlay_rejeicoes_auditoria.
-- Antes: financeiro/operacional/manager enxergavam todas as empresas (gate_25_policies_sem_tenant).
-- Agora: admin continua global; demais papéis só veem/escrevem linhas de empresas a que têm acesso
-- (empresa_acessivel). Escritas do sistema usam service_role (ignoram RLS). Número de policies inalterado.

ALTER POLICY bling_sync_logs_insert ON public.bling_sync_logs
  WITH CHECK (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'financeiro'::app_role) AND empresa_acessivel(empresa_id))
  );

ALTER POLICY bling_sync_logs_select ON public.bling_sync_logs
  USING (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR ((has_role((SELECT auth.uid()), 'financeiro'::app_role) OR has_role((SELECT auth.uid()), 'operacional'::app_role))
        AND empresa_acessivel(empresa_id))
  );

ALTER POLICY "Gestores leem auditoria de overlay" ON public.overlay_rejeicoes_auditoria
  USING (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'manager'::app_role) AND empresa_acessivel(empresa_id))
  );

ALTER POLICY "Gestores inserem auditoria de overlay" ON public.overlay_rejeicoes_auditoria
  WITH CHECK (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'manager'::app_role) AND empresa_acessivel(empresa_id))
  );

ALTER POLICY "Gestores atualizam auditoria de overlay" ON public.overlay_rejeicoes_auditoria
  USING (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'manager'::app_role) AND empresa_acessivel(empresa_id))
  )
  WITH CHECK (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'manager'::app_role) AND empresa_acessivel(empresa_id))
  );

ALTER POLICY "Gestores removem auditoria de overlay" ON public.overlay_rejeicoes_auditoria
  USING (
    has_role((SELECT auth.uid()), 'admin'::app_role)
    OR (has_role((SELECT auth.uid()), 'manager'::app_role) AND empresa_acessivel(empresa_id))
  );
