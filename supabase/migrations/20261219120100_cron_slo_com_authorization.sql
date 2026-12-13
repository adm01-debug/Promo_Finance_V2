-- O cron do snapshot SLO levava 401 do gateway em 100% das execucoes.
--
-- Medido em producao em 2026-12-13: net.http_post para
-- /functions/v1/calcular-slo-metrics-diario so com `x-cron-secret` devolveu
-- `401 {"code":"UNAUTHORIZED_NO_AUTH_HEADER"}` — esse erro e do gateway da
-- plataforma, que barra a chamada ANTES do handler. A funcao calcular-slo-
-- metrics-diario esta publicada com `verify_jwt = true` (o `verify_jwt = false`
-- do supabase/config.toml:398 so vale no proximo deploy dela), entao sem header
-- `Authorization` a chamada nunca chega em `exigirChamadaInterna`. O job
-- 20261216100000_cron_slo_metrics_diario existia e "rodava" todo dia as 23:55
-- sem gravar nada: `slo_metrics_diarias` continuava vazia.
--
-- Corrige mandando o `anon_key` (segredo publico, em vault) como Bearer — mesmo
-- padrao de 20261208091000_agenda_p13_health_score.sql:44. A prova de origem
-- continua sendo o `x-cron-secret` conferido pela guarda; o Bearer so satisfaz
-- o gateway. Funciona com verify_jwt true ou false, entao nao depende de deploy.
--
-- Prova do fix (producao, antes de versionar): mesma chamada com Bearer ->
-- `200 {"ok":true,"data":"2026-12-13","total_requisicoes":6807,...}` e linha
-- gravada em slo_metrics_diarias.
--
-- Idempotente: `cron.unschedule` antes do `cron.schedule`.

SELECT cron.unschedule('calcular-slo-metrics-diario')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'calcular-slo-metrics-diario'
);

SELECT cron.schedule(
  'calcular-slo-metrics-diario',
  '55 23 * * *',
  $$
    SELECT net.http_post(
      url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/calcular-slo-metrics-diario',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'anon_key' LIMIT 1
        ),
        'x-cron-secret', (
          SELECT valor FROM public.integration_secrets
          WHERE chave = 'internal_jobs' LIMIT 1
        )
      ),
      body    := '{"source":"pg_cron"}'::jsonb
    );
  $$
);
