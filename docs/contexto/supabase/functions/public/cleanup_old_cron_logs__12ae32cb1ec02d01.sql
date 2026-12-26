CREATE OR REPLACE FUNCTION public.cleanup_old_cron_logs()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$ SELECT 0 $function$
