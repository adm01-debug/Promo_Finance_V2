-- Guardar tudo (ordem do dono): nenhuma rotina apaga o histórico do agendador.
--
-- Substitui a 20261224003500, que nunca chegou a produção e passaria a apagar
-- cron.job_run_details já na aplicação. A função continua existindo, com a mesma
-- assinatura, e não apaga nada (nem cron.job_run_details nem cron_job_logs).
--
-- Para religar qualquer expurgo, só com ordem do dono. Pode rodar mais de uma vez.

CREATE OR REPLACE FUNCTION public.cleanup_old_cron_logs()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$ SELECT 0 $function$;

COMMENT ON FUNCTION public.cleanup_old_cron_logs() IS
  'Não apaga nada: o histórico do agendador é guardado para sempre.';

REVOKE ALL ON FUNCTION public.cleanup_old_cron_logs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_cron_logs() TO service_role;

-- cron_job_logs deixa de ter prazo: cleanup_log_tables() só apaga quem tem.
UPDATE public.retencao_politicas
   SET dias = NULL, coluna = NULL, filtro = NULL,
       motivo = 'Histórico de execução das rotinas: guardado para sempre',
       updated_at = now()
 WHERE tabela = 'public.cron_job_logs';

DO $pausa$
DECLARE
  r record;
BEGIN
  -- Sem pg_cron (banco local) não há o que pausar.
  IF to_regclass('cron.job') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'cron' AND p.proname = 'alter_job') THEN
    RETURN;
  END IF;
  FOR r IN SELECT jobid FROM cron.job WHERE active AND jobname = 'cleanup-cron-logs'
  LOOP
    PERFORM cron.alter_job(r.jobid, active := false);
  END LOOP;
END
$pausa$;
