-- Agenda o `eventos-despachante` no pg_cron: sem este job nada esvazia a outbox
-- do barramento de eventos (kit promo-tarefas).
--
-- Medido em 10/12/2026 no canônico bwwbeyolnnzppeuhgkcd, só leitura:
--   * `evento_destinos` 0 linhas, `outbox` 0, `outbox_entregas` 0, `evento_inbox` 0
--     — o barramento nunca carregou um evento.
--   * nenhum dos 45 jobs ativos em `cron.job` chamava o despachante.
-- O código do despachante existe (supabase/functions/eventos-despachante/index.ts,
-- `verify_jwt = false` no config.toml) e `eventos_reservar_lote`/`eventos_finalizar`
-- já estão no banco; faltava só a chamada periódica.
--
-- Uma prova de origem, não duas: o despachante tem `verify_jwt = false`, então o
-- gateway não pede JWT e o `Authorization: Bearer <anon_key>` dos jobs p13-* não se
-- aplica aqui. A autenticação é o header `x-cron-secret`, que o handler compara com
-- o env `PROMO_EVENTOS_CRON_SECRET` da própria Edge Function
-- (supabase/functions/_shared/promo-tarefas/eventos.ts:164-165: sem segredo responde
-- 500 `sem_segredo`; segredo diferente responde 401 `nao_autorizado`).
--
-- O service_role key NUNCA entra no comando do job: `cron.job.command` é legível por
-- qualquer papel do schema cron. O segredo sai de `integration_secrets` em tempo de
-- execução, como nos demais jobs deste banco.
--
-- Cadência de 1 minuto: é a que o cabeçalho do despachante declara ("chamada pelo
-- cron a cada minuto") e a mesma do `webhook-retry-worker-1min` já em produção. Com a
-- fila vazia cada execução é um SELECT com SKIP LOCKED que não reserva nada.
--
-- DEPOIS DE APLICAR, duas coisas ficam na mão do dono — sem elas o job roda e toma
-- 500/401 a cada minuto:
--   1. Publicar a Edge Function: `eventos-despachante` responde HTTP 404 hoje (nunca
--      foi implantada). O caminho é o workflow manual `functions-deploy.yml`, que já
--      lista a função no dropdown de aprovadas.
--   2. Pôr no segredo `PROMO_EVENTOS_CRON_SECRET` da Edge Function o MESMO valor que
--      esta migration gravou em `integration_secrets` na chave `promo_eventos_cron`
--      (o valor é gerado aqui e não aparece em nenhum lugar do código).
-- Entregar de fato ainda depende de uma rota ativa em `evento_destinos`, cadastrada
-- pelo painel `/admin/barramento`.
--
-- Idempotente: `ON CONFLICT DO NOTHING` preserva o valor já existente e o
-- agendamento passa por `cron.unschedule` antes de recriar.
--
-- REGRA 8: pg_cron/pg_net em produção — PR fica aberta para o dono.

CREATE EXTENSION IF NOT EXISTS pg_net SCHEMA extensions;

INSERT INTO public.integration_secrets (chave, nome, valor, descricao)
VALUES (
  'promo_eventos_cron',
  'promo_eventos_cron',
  COALESCE((SELECT valor FROM public.integration_secrets WHERE chave = 'promo_eventos_cron'), encode(gen_random_bytes(32), 'hex')),
  'Cron do barramento: chama eventos-despachante (x-cron-secret = PROMO_EVENTOS_CRON_SECRET da Edge)'
)
ON CONFLICT (chave) DO NOTHING;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1min';

SELECT cron.schedule(
  'eventos-despachante-1min',
  '* * * * *',
  $cron$
  SELECT net.http_post(
    url     := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-despachante',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'x-cron-secret', (
        SELECT valor FROM public.integration_secrets WHERE chave = 'promo_eventos_cron' LIMIT 1
      )
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);
