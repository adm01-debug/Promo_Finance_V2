-- Fecha os 12 gaps de gate_25_policies_sem_tenant(): policies que liberavam por has_role('admin'|'manager'|'operator')
-- Vocabulario (etapas 021/022): os rotulos sao gravados ja no mapa 1:1 de PESSOAS - manager -> financeiro,
-- operator -> operacional - porque a conferencia da 021 (20261213140000) aborta se restar rotulo aposentado.
-- sem checar a empresa. Decisão do dono (APROVADO 3): o papel continua global só para linhas de SISTEMA
-- (empresa_id NULL, ex.: telemetria e alertas do vigia); linhas de uma empresa exigem vínculo ativo com ela
-- (empresa_acessivel). Efeito hoje: nenhum (1 empresa, todos os admins vinculados); impede vazamento entre empresas
-- quando houver mais de uma. Tabelas sem empresa_id herdam o escopo do pai pela FK. Só ALTER POLICY (sem DROP).

-- alertas (vigia de saúde)
-- A policy foi criada direto em produção (fora do histórico versionado), por isso o replay do zero
-- precisa criá-la antes do ALTER. Em produção o IF NOT EXISTS é no-op.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname = 'public' AND tablename = 'alertas'
                   AND policyname = 'Admins podem ver alertas do vigia de saude') THEN
    CREATE POLICY "Admins podem ver alertas do vigia de saude" ON public.alertas
      FOR SELECT TO authenticated
      USING (tipo = 'monitor_health' AND has_role((SELECT auth.uid()), 'admin'::app_role)
             AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));
  END IF;
END $$;

ALTER POLICY "Admins podem ver alertas do vigia de saude" ON public.alertas
  USING (tipo = 'monitor_health' AND has_role((SELECT auth.uid()), 'admin'::app_role)
         AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));

-- alerts_sent (escopo pelo alerta pai)
ALTER POLICY "Admins can delete alerts sent" ON public.alerts_sent
  USING (has_role((SELECT auth.uid()), 'admin'::app_role)
         AND EXISTS (SELECT 1 FROM public.alerts a WHERE a.id = alerts_sent.alert_id
                     AND (a.empresa_id IS NULL OR empresa_acessivel(a.empresa_id))));
ALTER POLICY "Authorized roles can view alerts sent" ON public.alerts_sent
  USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'financeiro'::app_role) OR has_role((SELECT auth.uid()), 'operacional'::app_role))
         AND EXISTS (SELECT 1 FROM public.alerts a WHERE a.id = alerts_sent.alert_id
                     AND (a.empresa_id IS NULL OR empresa_acessivel(a.empresa_id))));
ALTER POLICY "Managers can update alerts sent" ON public.alerts_sent
  USING ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'financeiro'::app_role))
         AND EXISTS (SELECT 1 FROM public.alerts a WHERE a.id = alerts_sent.alert_id
                     AND (a.empresa_id IS NULL OR empresa_acessivel(a.empresa_id))));
ALTER POLICY "System can insert alerts sent" ON public.alerts_sent
  WITH CHECK ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'financeiro'::app_role) OR has_role((SELECT auth.uid()), 'operacional'::app_role))
              AND EXISTS (SELECT 1 FROM public.alerts a WHERE a.id = alerts_sent.alert_id
                          AND (a.empresa_id IS NULL OR empresa_acessivel(a.empresa_id))));

-- asaas_sync_queue (escopo pelo pagamento Asaas)
ALTER POLICY "asaas_sync_admin_all" ON public.asaas_sync_queue
  USING (has_role((SELECT auth.uid()), 'admin'::app_role)
         AND EXISTS (SELECT 1 FROM public.asaas_payments p WHERE p.id = asaas_sync_queue.asaas_payment_id AND empresa_acessivel(p.empresa_id)))
  WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role)
         AND EXISTS (SELECT 1 FROM public.asaas_payments p WHERE p.id = asaas_sync_queue.asaas_payment_id AND empresa_acessivel(p.empresa_id)));

-- bling_webhook_events (coluna criada fora do histórico versionado; no-op em produção)
ALTER TABLE public.bling_webhook_events ADD COLUMN IF NOT EXISTS empresa_id uuid;
ALTER POLICY "bling_webhook_events_admin_select" ON public.bling_webhook_events
  USING (has_role((SELECT auth.uid()), 'admin'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));

-- query_telemetry
ALTER POLICY "Admins can manage telemetry" ON public.query_telemetry
  USING (has_role((SELECT auth.uid()), 'admin'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)))
  WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));
ALTER POLICY "Managers can view telemetry" ON public.query_telemetry
  USING (has_role((SELECT auth.uid()), 'financeiro'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));
ALTER POLICY "System can insert telemetry" ON public.query_telemetry
  WITH CHECK ((has_role((SELECT auth.uid()), 'admin'::app_role) OR has_role((SELECT auth.uid()), 'financeiro'::app_role) OR has_role((SELECT auth.uid()), 'operacional'::app_role))
              AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));

-- regua_cobranca_etapas (escopo pela régua)
ALTER POLICY "Admins can manage stages" ON public.regua_cobranca_etapas
  USING (has_role((SELECT auth.uid()), 'admin'::app_role)
         AND EXISTS (SELECT 1 FROM public.regua_cobranca r WHERE r.id = regua_cobranca_etapas.regua_id
                     AND (r.empresa_id IS NULL OR empresa_acessivel(r.empresa_id))));

-- security_alerts (coluna criada fora do histórico versionado; no-op em produção)
ALTER TABLE public.security_alerts ADD COLUMN IF NOT EXISTS empresa_id uuid;
ALTER POLICY "security_alerts_admin_all" ON public.security_alerts
  USING (has_role((SELECT auth.uid()), 'admin'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)))
  WITH CHECK (has_role((SELECT auth.uid()), 'admin'::app_role) AND (empresa_id IS NULL OR empresa_acessivel(empresa_id)));
