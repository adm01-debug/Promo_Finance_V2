-- Agendamento do snapshot diario de SLO.
--
-- Antes desta migration:
--   * a edge `calcular-slo-metrics-diario` (guard `exigirChamadaInterna`) estava
--     escrita e testada, o painel `src/components/admin/SLOPanel.tsx` e a tela
--     `/configuracoes` ja liam `slo_metrics_diarias`, e o painel prometia
--     "O primeiro sera gerado as 23:55" — mas NENHUM `cron.schedule` chamava a
--     funcao. `scripts/integrity/baseline/expected-crons.json` nao listava o job
--     e `slo_metrics_diarias` ficava vazia em producao para sempre.
--   * Tela pronta, backend pronto, produtor ausente — mesmo padrao dos jobs
--     tributarios (20261126122000_cron_tributarios_alertas_relatorios.sql).
--
-- Idempotente: `cron.unschedule` antes do `cron.schedule`.
--
-- REGRA 8: DDL de producao (pg_cron/pg_net) + `verify_jwt = false` em
-- supabase/config.toml. Nao aplicar sem aval do dono.
--
-- Pre-requisitos ja garantidos no repo:
--   * o segredo `internal_jobs` em `integration_secrets` — a chave padrao de
--     `exigirChamadaInterna` (supabase/functions/_shared/auth-guard.ts:294).
--     `cron_secret` NAO e lida pela guarda.
--   * a coluna `slo_metrics_diarias.servico` (`NOT NULL`, sem default) vem da
--     migration 20261217090000_servico_em_slo_metrics_diarias.sql; a edge grava
--     `servico: 'geral'`.

CREATE EXTENSION IF NOT EXISTS pg_net SCHEMA extensions;

SELECT cron.unschedule('calcular-slo-metrics-diario')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'calcular-slo-metrics-diario'
);

-- 23:55 (Brasilia): fecha o dia corrente com o agregado das ultimas 24h, como o
-- painel anuncia, e fica depois de todos os jobs horarios (:00/:20/:30/:45) e
-- do `marcar-contas-vencidas` (03:05). A edge faz upsert por (servico, data) e
-- apaga snapshots com mais de 90 dias, entao reexecutar no dia e seguro.
SELECT cron.schedule(
  'calcular-slo-metrics-diario',
  '55 23 * * *',
  $$
    SELECT net.http_post(
      url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/calcular-slo-metrics-diario',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'x-cron-secret', (
          SELECT valor FROM public.integration_secrets
          WHERE chave = 'internal_jobs' LIMIT 1
        )
      ),
      body    := '{"source":"pg_cron"}'::jsonb
    );
  $$
);