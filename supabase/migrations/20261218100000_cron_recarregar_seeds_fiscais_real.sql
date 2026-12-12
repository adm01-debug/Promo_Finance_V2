-- Recarga diaria dos seeds fiscais: o job existe em producao, mas o comando e um
-- placeholder que devolve "ok" sem recarregar nada.
--
-- Evidencia:
--   * `scripts/integrity/baseline/expected-crons.json` lista
--     `recarregar-seeds-fiscais-diario` em `0 0 * * *`, entao o job existe em
--     producao — mas nenhuma migration o agendava e a auditoria de 2026-11-20
--     (AUD_PxI C6-004, docs/auditoria/AUDITORIA_PLANEJADO_X_IMPLEMENTADO_2026-11-20.md:3339)
--     registra o comando como JOB_PLACEHOLDER.
--   * `public.recarregar_seeds_fiscais(text)` ja tem a implementacao completa
--     (20260825110000_reconciliar_schema_v3_completo.sql:3402): normaliza os
--     protocolos ST, roda as invariantes, tira snapshot com checksum e grava em
--     `catalogos_fiscais_cargas`. So o agendamento apontava para o vazio.
--
-- O horario e o mesmo do baseline, entao o guard de crons nao acusa desvio:
-- troca apenas o comando do job.
--
-- Idempotente: `cron.unschedule` antes do `cron.schedule`.
--
-- REGRA 8: DDL de producao (pg_cron). Nao aplicar sem aval do dono.

SELECT cron.unschedule('recarregar-seeds-fiscais-diario')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'recarregar-seeds-fiscais-diario'
);

SELECT cron.schedule(
  'recarregar-seeds-fiscais-diario',
  '0 0 * * *',
  $$ SELECT public.recarregar_seeds_fiscais('cron'); $$
);