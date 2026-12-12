-- Vigia de saúde visível para qualquer admin.
--
-- `monitor-health` roda a cada 30 min (cron `monitor-health-check`) e grava em
-- `public.alertas` com `user_id` de UM admin global
-- (supabase/functions/monitor-health/index.ts:288). As policies existentes só
-- liberam o dono da linha (`uid() = user_id`), então a falha de cron/webhook
-- detectada pelo vigia fica invisível para todos os outros admins -- e
-- `src/components/admin/VigiaSaudePanel.tsx` mostra "permission denied for table
-- alertas" para quem não é o dono da linha.
--
-- Aditiva e estreita: só SELECT, só `tipo = 'monitor_health'` (alerta de
-- infraestrutura, sem dado de cliente ou de empresa), só admin.
--
-- Trabalho resgatado da branch `claude/feat-painel-vigia-saude-261207-0052`:
-- o painel, o hook e o teste chegaram à main, esta migration não.
-- Baseline: `scripts/integrity/baseline/expected-policies.json` (chave `alertas`) sobe de 3 para 4
-- numa PR de `chore` depois que esta migration rodar em staging/producao -- no mesmo PR o gate #26
-- reprova ("policies.changed: alertas 4 -> 3") porque o baseline descreve o estado aplicado no banco.

DROP POLICY IF EXISTS "Admins podem ver alertas do vigia de saude" ON public.alertas;

CREATE POLICY "Admins podem ver alertas do vigia de saude"
ON public.alertas
FOR SELECT
TO authenticated
USING (tipo = 'monitor_health' AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
