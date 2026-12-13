CREATE OR REPLACE FUNCTION public.admin_run_daily_cleanup()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_log jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  PERFORM public.run_daily_cleanup_with_logging();
  SELECT to_jsonb(l) INTO v_log FROM public.cron_job_logs l
  WHERE l.job_name = 'daily_cleanup' AND l.executed_at = now() ORDER BY l.created_at DESC LIMIT 1;
  RETURN v_log;
END;
$function$
