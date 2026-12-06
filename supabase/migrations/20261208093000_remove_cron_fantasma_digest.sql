-- 20261208093000 — remove_cron_fantasma_digest
--
-- Reconstruída do estado atual de cron.job em produção (statements NULL em
-- supabase_migrations.schema_migrations; DDL aplicado via supabase_db_query).
--
-- O que faz: remove o job diário do digest de conformidade, que duplicava o
-- job horário `enviar-digest-conformidade-horario` e mandava e-mail repetido.
-- Produção hoje tem só o horário ativo.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'enviar-digest-conformidade-diario') THEN
    PERFORM cron.unschedule('enviar-digest-conformidade-diario');
  END IF;
END
$$;
