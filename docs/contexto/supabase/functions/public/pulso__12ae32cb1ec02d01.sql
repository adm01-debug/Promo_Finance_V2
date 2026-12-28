CREATE OR REPLACE FUNCTION public.pulso()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('agora', now(), 'rotinas', jsonb_build_array(
    jsonb_build_object('nome', 'agendador', 'limite_minutos', 10, 'pausada', false,
      'ultima_boa', (SELECT d.start_time FROM cron.job_run_details d
                      WHERE d.start_time IS NOT NULL AND d.status <> 'failed' ORDER BY d.runid DESC LIMIT 1)),
    jsonb_build_object('nome', 'vigia_interno', 'limite_minutos', 90,
      'pausada', NOT EXISTS (SELECT 1 FROM cron.job j WHERE j.jobname = 'monitor-health-check' AND j.active),
      'ultima_boa', (SELECT l.executed_at FROM public.cron_job_logs l WHERE l.job_name = 'monitor-health' AND l.success
                      ORDER BY l.executed_at DESC LIMIT 1),
      'ultima_tentativa', (SELECT l.executed_at FROM public.cron_job_logs l WHERE l.job_name = 'monitor-health'
                            ORDER BY l.executed_at DESC LIMIT 1))))
$function$
