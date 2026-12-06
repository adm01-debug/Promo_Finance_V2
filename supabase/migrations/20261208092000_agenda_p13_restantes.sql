-- 20261208092000 — agenda_p13_restantes
--
-- Reconstruída do estado atual de cron.job em produção (statements NULL em
-- supabase_migrations.schema_migrations; DDL aplicado via supabase_db_query).
--
-- O que faz: agenda os 3 jobs restantes do P13 — detecção de anomalias
-- (30 min), ações recomendadas (diário) e resumo executivo (semanal).
-- cron.schedule é upsert por jobname: replay não duplica os jobs.

SELECT cron.schedule(
  'p13-detectar-anomalias',
  '*/30 * * * *',
  $cron$
  SELECT net.http_post(
    url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/detectar-anomalias-financeiras',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key' LIMIT 1),
      'x-cron-secret', (
        SELECT valor FROM public.integration_secrets WHERE chave = 'anomalias_financeiras_cron' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);

SELECT cron.schedule(
  'p13-gerar-acoes-recomendadas',
  '0 6 * * *',
  $cron$
  SELECT net.http_post(
    url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/gerar-acoes-recomendadas',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key' LIMIT 1),
      'x-cron-secret', (
        SELECT valor FROM public.integration_secrets WHERE chave = 'p13_gerar_acoes_recomendadas' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron$
);

SELECT cron.schedule(
  'p13-resumo-executivo-semanal',
  '0 18 * * 0',
  $cron$
  SELECT net.http_post(
    url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/gerar-resumo-executivo-semanal',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key' LIMIT 1),
      'x-cron-secret', (
        SELECT valor FROM public.integration_secrets WHERE chave = 'p13_resumo_executivo_semanal' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron$
);
