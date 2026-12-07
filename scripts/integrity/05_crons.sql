-- 05_crons.sql — Cron jobs presentes, ativos, schedule esperado e execução recente.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH
expected AS (
  SELECT
    (elem->>'jobname')::text AS jobname,
    (elem->>'schedule')::text AS schedule
  FROM jsonb_array_elements((:'expected_crons')::jsonb) AS elem
),
active AS (
  SELECT jobname, schedule
  FROM cron.job
  WHERE active = true
),
missing AS (
  SELECT string_agg(jobname, ',') AS list
  FROM expected e
  WHERE NOT EXISTS (SELECT 1 FROM active a WHERE a.jobname = e.jobname)
),
mismatched AS (
  SELECT string_agg(e.jobname || ':' || e.schedule || '!=' || a.schedule, ',') AS list
  FROM expected e
  JOIN active a ON a.jobname = e.jobname
  WHERE a.schedule <> e.schedule
),
unexpected AS (
  -- E-219: o baseline é inventário fechado. Job ativo que ninguém declarou é
  -- shim de replay, teste esquecido ou criação manual — todos já produziram
  -- incidente (ver 'enviar-digest-conformidade-diario').
  SELECT string_agg(a.jobname, ',') AS list
  FROM active a
  WHERE NOT EXISTS (SELECT 1 FROM expected e WHERE e.jobname = a.jobname)
),
placeholder AS (
  -- Comando que não faz nada (`SELECT 1;` e afins) reporta sucesso todo dia e
  -- mascara a falha do job real que ele deveria substituir.
  SELECT string_agg(a.jobname, ',') AS list
  FROM active a
  JOIN cron.job j ON j.jobname = a.jobname
  WHERE regexp_replace(lower(j.command), '[\s;]', '', 'g') IN ('select1')
),
counts AS (
  SELECT
    (SELECT count(*) FROM active)                   AS n_active,
    (SELECT count(*) FROM expected)                 AS n_expected,
    (SELECT count(*) FROM cron.job_run_details
      WHERE start_time > now() - interval '5 minutes') AS recent_runs
)
SELECT * FROM (
  SELECT 'crons.active_count',
         CASE WHEN n_active >= n_expected THEN 'pass' ELSE 'fail' END,
         n_expected::text, n_active::text, ''
    FROM counts
  UNION ALL
  SELECT 'crons.all_expected_present',
         CASE WHEN list IS NULL THEN 'pass' ELSE 'fail' END,
         'all', COALESCE(list,'-'), 'faltando: ' || COALESCE(list,'')
    FROM missing
  UNION ALL
  SELECT 'crons.schedules_match',
         CASE WHEN list IS NULL THEN 'pass' ELSE 'fail' END,
         'exact', COALESCE(list,'-'), 'schedules divergentes: ' || COALESCE(list,'')
    FROM mismatched
  UNION ALL
  SELECT 'crons.sem_job_inesperado',
         CASE WHEN list IS NULL THEN 'pass' ELSE 'fail' END,
         'nenhum', COALESCE(list,'-'), 'ativos fora do baseline: ' || COALESCE(list,'')
    FROM unexpected
  UNION ALL
  SELECT 'crons.sem_comando_placeholder',
         CASE WHEN list IS NULL THEN 'pass' ELSE 'fail' END,
         'nenhum', COALESCE(list,'-'), 'jobs que só fazem SELECT 1: ' || COALESCE(list,'')
    FROM placeholder
  UNION ALL
  SELECT 'crons.recent_activity',
         CASE WHEN recent_runs > 0 THEN 'pass' ELSE 'unverified' END,
         '>0 em 5min', recent_runs::text,
         'sem execuções recentes — pode ser normal se acabou de subir'
    FROM counts
) x;
