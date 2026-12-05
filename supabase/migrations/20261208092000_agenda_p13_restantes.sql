-- Etapa 206: replica o agendamento provado na etapa 205 para as outras tres
-- Edge Functions do painel P13.
--
-- Antes: `SELECT jobid FROM cron.job WHERE jobname LIKE 'p13-%'` devolvia zero
-- linhas e nenhuma das chaves de segredo abaixo existia em
-- `integration_secrets`. As tres funcoes tinham guard pronto e
-- `verify_jwt = true`, mas nunca eram chamadas fora do clique manual do painel.
--
-- Cada funcao le a SUA chave (nao existe chave compartilhada):
--   detectar-anomalias-financeiras  -> 'anomalias_financeiras_cron'
--   gerar-resumo-executivo-semanal  -> 'p13_resumo_executivo_semanal'
--   gerar-acoes-recomendadas        -> 'p13_gerar_acoes_recomendadas'
--
-- Schedules iguais aos rotulos que src/components/admin/AutomacoesTab.tsx ja
-- anuncia, para o painel nao mentir.
--
-- `p13-refresh-benchmark` e `p13-cleanup-acoes-expiradas` NAO sao agendados
-- aqui: nao existe Edge Function nem funcao de banco para eles (etapa 207).
--
-- Corpo '{}' porque os tres schemas Zod usam .strict() com campos opcionais e
-- rejeitariam {"source":"pg_cron"} com 422 (provado na etapa 205).
--
-- Idempotente: segredos com ON CONFLICT DO NOTHING e `cron.unschedule` antes
-- de recriar cada job.
--
-- BLOQUEIO CONHECIDO (nao e do agendamento): as duas funcoes que chamam IA
-- dependem de `LOVABLE_API_KEY`, que NAO existe nos secrets das Edge Functions
-- em producao (34 secrets conferidos via API de Management). Provado em
-- producao: resumo semanal e acoes recomendadas respondem 200 mas registram
-- erro 401 "Invalid API key format" no resultado. Sem a chave, elas ficam
-- agendadas e sem efeito util; com a chave, passam a funcionar sem tocar no
-- agendamento. O dono precisa fornecer a chave.
--
-- ATENCAO AO CUSTO: detectar-anomalias a cada 30 min e gerar-acoes-recomendadas
-- usam IA paga. Cadencia menor e decisao do dono (AGENTS.md secao 6.6).
--
-- REGRA 8: pg_cron/pg_net em produção — PR fica aberta para o dono.

CREATE EXTENSION IF NOT EXISTS pg_net SCHEMA extensions;

INSERT INTO public.integration_secrets (chave, nome, valor, descricao)
SELECT v.chave, v.chave, encode(gen_random_bytes(32), 'hex'), v.descricao
FROM (VALUES
  ('anomalias_financeiras_cron',      'Cron: detector de anomalias financeiras (etapa 206)'),
  ('p13_resumo_executivo_semanal',    'Cron P13: resumo executivo semanal (etapa 206)'),
  ('p13_gerar_acoes_recomendadas',    'Cron P13: geracao de acoes recomendadas (etapa 206)')
) AS v(chave, descricao)
ON CONFLICT (chave) DO NOTHING;

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname IN (
  'p13-detectar-anomalias',
  'p13-resumo-executivo-semanal',
  'p13-gerar-acoes-recomendadas'
);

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
