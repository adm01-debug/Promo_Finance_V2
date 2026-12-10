-- Etapa 205: primeiro cron job p13-*, provando o caminho de chamada de uma Edge
-- Function com `verify_jwt = true` (calcular-health-score-operacional).
--
-- O painel Admin (src/components/admin/AutomacoesTab.tsx) monitora seis nomes
-- p13-* que nunca existiram em cron.job: o card "Automações Programadas (P13)"
-- renderizava vazio e o health score operacional só rodava no clique manual.
--
-- Chamada com duas provas de origem, cada uma cobrindo uma camada diferente:
--   * `Authorization: Bearer <anon_key>` (lido do Vault em tempo de execução)
--     — o gateway do Supabase recusa antes do handler quando `verify_jwt` é
--     true, e o pg_cron não envia JWT sozinho.
--   * `x-cron-secret` conferido por `exigirChamadaInterna`
--     (supabase/functions/_shared/auth-guard.ts) contra `integration_secrets`.
--     O service_role key NUNCA entra no comando do job: `cron.job.command` é
--     legível por qualquer papel do schema cron.
--
-- Idempotente: a coluna `valor` de integration_secrets tem
-- DEFAULT encode(gen_random_bytes(32),'hex') aqui reforçado com COALESCE,
-- e o agendamento passa por `cron.unschedule` antes de recriar.
--
-- REGRA 8: pg_cron/pg_net em produção — PR fica aberta para o dono.

CREATE EXTENSION IF NOT EXISTS pg_net SCHEMA extensions;

INSERT INTO public.integration_secrets (chave, nome, valor, descricao)
VALUES (
  'p13_health_score_diario',
  'p13_health_score_diario',
  COALESCE((SELECT valor FROM public.integration_secrets WHERE chave = 'p13_health_score_diario'), encode(gen_random_bytes(32), 'hex')),
  'Cron P13: health score operacional diario (etapa 205)'
)
ON CONFLICT (chave) DO NOTHING;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'p13-health-score-diario';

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
    -- corpo vazio de proposito: OptionalEmpresaIdSchema usa .strict() e
    -- rejeitaria {"source":"pg_cron"} com 422 (provado em producao).
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cron$
);
