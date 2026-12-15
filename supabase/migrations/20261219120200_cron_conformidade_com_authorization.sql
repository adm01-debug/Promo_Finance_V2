-- O cron do snapshot de conformidade nunca executou desde julho de 2026.
--
-- Medido em producao em 2026-12-13: net.http_post para
-- /functions/v1/gerar-snapshots-conformidade so com `x-cron-secret` devolveu
-- `401 {"code":"UNAUTHORIZED_NO_AUTH_HEADER"}` — erro do gateway da plataforma,
-- que barra a chamada ANTES do handler. A funcao esta publicada com
-- `verify_jwt = true`, entao sem header `Authorization` a chamada nunca chega na
-- guarda que confere o segredo. Resultado: `conformidade_snapshots` tem 12 linhas
-- e a ultima e de 2026-07-29, embora o job `gerar-snapshots-conformidade-mensal`
-- (`0 4 5 * *`) exista e apareca como agendado.
--
-- Corrige mandando o `anon_key` (segredo publico, em vault) como Bearer — mesmo
-- padrao de 20261208091000_agenda_p13_health_score.sql:44 e de
-- 20261219120100_cron_slo_com_authorization.sql. A prova de origem continua sendo
-- o `x-cron-secret` conferido dentro do handler
-- (supabase/functions/gerar-snapshots-conformidade/index.ts:84-98); o Bearer so
-- satisfaz o gateway. Funciona com verify_jwt true ou false, entao nao depende de
-- deploy da funcao.
--
-- Prova do fix (producao, antes de versionar): mesma chamada, acrescentando
-- `Authorization: Bearer <anon_key>`, devolveu
-- `200 {"ok":true,"hoje":"2026-12-13","competencias":["2026-11"],
-- "empresasProcessadas":1,"snapshots":1,"alertasCriados":2,"falhas":[]}`.
--
-- Idempotente: `cron.unschedule` antes do `cron.schedule`.

SELECT cron.unschedule('gerar-snapshots-conformidade-mensal')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'gerar-snapshots-conformidade-mensal'
);

SELECT cron.schedule(
  'gerar-snapshots-conformidade-mensal',
  '0 4 5 * *',
  $$
    SELECT net.http_post(
      url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/gerar-snapshots-conformidade',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'anon_key' LIMIT 1
        ),
        'x-cron-secret', (
          SELECT valor FROM public.integration_secrets
          WHERE chave = 'conformidade_cron' LIMIT 1
        )
      ),
      body    := '{"source":"pg_cron"}'::jsonb
    );
  $$
);
