CREATE OR REPLACE FUNCTION public.admin_backfill_empresa_id(_dry_run boolean DEFAULT true, p_confirmacao text DEFAULT NULL::text)
 RETURNS TABLE(tabela text, estrategia text, registros_ajustados bigint, pendentes bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_inicio timestamptz := clock_timestamp();
  v_rows jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(_dry_run, true) AND p_confirmacao IS DISTINCT FROM 'APLICAR' THEN
    RAISE EXCEPTION 'Confirmação inválida: digite APLICAR para gravar o backfill' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb) INTO v_rows FROM public.backfill_empresa_id(coalesce(_dry_run, true)) b;
  IF NOT coalesce(_dry_run, true) THEN
    INSERT INTO public.cron_job_logs (job_name, executed_at, completed_at, duration_ms, result, success)
    VALUES ('admin_backfill_empresa_id', now(), clock_timestamp(),
      round(extract(milliseconds FROM clock_timestamp() - v_inicio))::integer,
      jsonb_build_object('usuario', (SELECT auth.uid()), 'tabelas', v_rows), true);
  END IF;
  RETURN QUERY
    SELECT x->>'tabela', x->>'estrategia', (x->>'registros_ajustados')::bigint, (x->>'pendentes')::bigint
    FROM jsonb_array_elements(v_rows) x;
END;
$function$
