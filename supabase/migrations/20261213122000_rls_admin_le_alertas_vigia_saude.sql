-- Vigia de saúde visível para qualquer admin.
--
-- `monitor-health` roda a cada 30 min (cron `monitor-health-check`) e grava em
-- `public.alertas` com `user_id` de UM admin global
-- (supabase/functions/monitor-health/index.ts:288). As policies existentes só
-- liberam o dono da linha (`uid() = user_id`) ou linhas de sistema com
-- `user_id IS NULL`, então a falha de cron/webhook detectada pelo vigia ficava
-- invisível para todos os outros admins — e sem tela nenhuma no sistema.
--
-- Esta policy é aditiva e estreita: só SELECT, só `tipo = 'monitor_health'`
-- (alerta de infraestrutura, sem dado de cliente ou de empresa), só admin.
-- Aplicada em produção via supabase_db_query antes do commit.
-- Idempotente: 20261213110000_rls_admin_escopo_empresa_gate25.sql roda antes e ja cria esta
-- policy com o escopo de empresa (empresa_acessivel). Sem o guard, o replay do zero duplica a
-- policy e aborta (policy ... for table "alertas" already exists).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname = 'public' AND tablename = 'alertas'
                   AND policyname = 'Admins podem ver alertas do vigia de saude') THEN
    CREATE POLICY "Admins podem ver alertas do vigia de saude"
    ON public.alertas
    FOR SELECT
    TO authenticated
    USING (tipo = 'monitor_health' AND has_role((SELECT auth.uid()), 'admin'::app_role));
  END IF;
END $$;
