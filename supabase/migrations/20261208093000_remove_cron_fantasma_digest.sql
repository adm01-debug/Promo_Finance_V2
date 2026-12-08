-- E-218 (ACH-CI-13): remove o job fantasma 'enviar-digest-conformidade-diario'.
--
-- Ele nasceu como shim (20260726180528) para o cron.unschedule() da
-- 20260726180529 ter o que remover, mas ficou ativo em produção rodando
-- literalmente `SELECT 1` todos os dias às 08:00 e reportando sucesso — o que
-- polui cron.job_run_details e mascara falha real do digest horário.
-- O job real (jobid 42, 'enviar-digest-conformidade-horario', chama
-- public.invocar_digest_conformidade()) não é tocado.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'enviar-digest-conformidade-diario') THEN
    PERFORM cron.unschedule('enviar-digest-conformidade-diario');
  END IF;
END $$;
