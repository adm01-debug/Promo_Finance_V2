-- 20261208091000 — agenda_p13_health_score
--
-- Reconstruída do estado atual de cron.job em produção (statements NULL em
-- supabase_migrations.schema_migrations; DDL aplicado via supabase_db_query).
--
-- O que faz: agenda o cálculo diário do health score operacional. Sem este
-- job a tela de health score fica com o último valor calculado à mão.
-- cron.schedule é upsert por jobname: replay não duplica o job.

SELECT cron.schedule(
  'p13-health-score-diario',
  '0 7 * * *',
  $cron$
  SELECT net.http_post(
    url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/calcular-health-score-operacional',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key' LIMIT 1),
      'x-cron-secret', (
        SELECT valor FROM public.integration_secrets WHERE chave = 'p13_health_score_diario' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);
