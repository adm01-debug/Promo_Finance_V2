CREATE OR REPLACE FUNCTION public.admin_drop_old_partitions(p_table text, p_retention_months integer, p_confirmacao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_inicio timestamptz := clock_timestamp();
  v_result jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF p_confirmacao IS DISTINCT FROM p_table THEN
    RAISE EXCEPTION 'Confirmação inválida: digite o nome da tabela (%)', p_table USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = p_table AND c.relkind = 'p'
  ) THEN
    RAISE EXCEPTION 'Tabela particionada não encontrada: %', p_table USING ERRCODE = '22023';
  END IF;
  v_result := public.drop_old_partitions(p_table, p_retention_months);
  INSERT INTO public.cron_job_logs (job_name, executed_at, completed_at, duration_ms, result, success)
  VALUES ('admin_drop_old_partitions', now(), clock_timestamp(),
    round(extract(milliseconds FROM clock_timestamp() - v_inicio))::integer,
    v_result || jsonb_build_object('usuario', (SELECT auth.uid()), 'retention_months', p_retention_months), true);
  RETURN v_result;
END;
$function$
