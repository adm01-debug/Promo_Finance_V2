-- cleanup_old_cron_logs: o cron `cleanup-cron-logs` roda todo domingo e nao apagava nada.
--
-- Estado medido no banco de producao em 2026-12-23T19:53Z (inventario-estado):
--   cron.job_run_details: 330.470 linhas / 197.001.216 bytes, 303.342 com mais de 7 dias,
--   mais antiga de 2026-08-23. O job `cleanup-cron-logs` esta ativo, roda `0 4 * * 0` e
--   nao registra falha — porque a funcao era um stub que devolvia 0:
--
--       CREATE OR REPLACE FUNCTION public.cleanup_old_cron_logs()
--       RETURNS integer LANGUAGE sql AS $$ SELECT 0 $$;
--       (20260619150007_create-stubs-revoke-anon-fns.sql, unica definicao no historico)
--
-- Ou seja: "sem falha" no monitoramento nao significava "limpou"; significava "nao fez nada".
-- A tabela cresce sem limite e o historico de execucao dos crons fica caro de consultar.
--
-- Correcao: apaga em lotes (nunca um DELETE unico numa tabela de centenas de milhares de
-- linhas, que manteria lock e inflaria o WAL), preserva os 7 dias mais recentes e devolve
-- quantas linhas removeu. Mantem a assinatura `() RETURNS integer` e os privilegios atuais
-- (SECURITY DEFINER + service_role), entao o job de cron nao precisa ser tocado.
--
-- Retencao de 7 dias acompanha o que o inventario ja usa como janela
-- (`start_time <= now() - interval '7 days'` em scripts/inventario/banco.sql:147).

CREATE OR REPLACE FUNCTION public.cleanup_old_cron_logs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'cron'
AS $function$
DECLARE
  v_lote       integer := 5000;
  v_dias       integer := 7;
  v_total      bigint  := 0;
  v_apagadas   integer := 0;
  v_inicio     timestamptz := clock_timestamp();
BEGIN
  -- Serializa com qualquer outra execucao (cron manual sobreposto, por exemplo) sem
  -- bloquear a transacao: se outra execucao ja esta limpando, esta sai como 0.
  IF NOT pg_try_advisory_xact_lock(hashtext('cleanup_old_cron_logs')) THEN
    RETURN 0;
  END IF;

  LOOP
    DELETE FROM cron.job_run_details
     WHERE runid IN (
       SELECT runid
         FROM cron.job_run_details
        WHERE start_time < now() - make_interval(days => v_dias)
        ORDER BY start_time
        LIMIT v_lote
     );

    GET DIAGNOSTICS v_apagadas = ROW_COUNT;
    v_total := v_total + v_apagadas;
    EXIT WHEN v_apagadas < v_lote;
  END LOOP;

  INSERT INTO public.cron_job_logs (job_name, status, started_at, finished_at, duration_ms, result, success)
  VALUES (
    'cleanup_old_cron_logs',
    CASE WHEN v_total > 0 THEN 'success' ELSE 'idle' END,
    v_inicio,
    clock_timestamp(),
    (extract(epoch FROM clock_timestamp() - v_inicio) * 1000)::integer,
    jsonb_build_object('apagadas', v_total, 'retencao_dias', v_dias),
    true
  );

  RETURN v_total::integer;
END;
$function$;

COMMENT ON FUNCTION public.cleanup_old_cron_logs() IS
  'Apaga cron.job_run_details com mais de 7 dias, em lotes de 5000, e registra quantas linhas removeu em cron_job_logs. Substitui o stub `SELECT 0` que mantinha o cron sem efeito (303.342 linhas / 197 MB acumulados ate 2026-12-23).';

-- Privilegios: o cron roda como owner do banco. Nenhum papel da aplicacao precisa disto.
REVOKE ALL ON FUNCTION public.cleanup_old_cron_logs() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.cleanup_old_cron_logs() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.cleanup_old_cron_logs() FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.cleanup_old_cron_logs() TO service_role';
  END IF;
END
$$;

-- Primeira execucao no deploy: o job semanal roda domingo, e o acumulado de 197 MB nao
-- pode esperar ate la. Uma chamada unica aqui, com o mesmo lote/retentativa da funcao.
DO $$
DECLARE
  v_apagadas integer;
BEGIN
  IF to_regclass('cron.job_run_details') IS NULL THEN
    RAISE NOTICE 'cron.job_run_details inexistente nesta base: limpeza inicial ignorada';
    RETURN;
  END IF;
  v_apagadas := public.cleanup_old_cron_logs();
  RAISE NOTICE 'cleanup_old_cron_logs inicial: % linha(s) removida(s)', v_apagadas;
END
$$;