CREATE OR REPLACE FUNCTION public.rotinas_do_dia()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('sucesso', count(*) FILTER (WHERE d.status = 'succeeded'),
                            'falha', count(*) FILTER (WHERE d.status = 'failed'))
    FROM cron.job_run_details d
   WHERE d.start_time > now() - interval '24 hours'
$function$
