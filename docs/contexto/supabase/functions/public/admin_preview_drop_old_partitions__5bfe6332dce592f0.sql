CREATE OR REPLACE FUNCTION public.admin_preview_drop_old_partitions(p_table text, p_retention_months integer)
 RETURNS TABLE(particao text, limite_superior date, tamanho_bytes bigint, sera_removida boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_cutoff date;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF p_retention_months IS NULL OR p_retention_months < 1 THEN
    RAISE EXCEPTION 'retention_months deve ser >= 1' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = p_table AND c.relkind = 'p'
  ) THEN
    RAISE EXCEPTION 'Tabela particionada não encontrada: %', p_table USING ERRCODE = '22023';
  END IF;
  v_cutoff := (date_trunc('month', now()) - make_interval(months => p_retention_months))::date;
  RETURN QUERY
    SELECT s.relname, s.upper_bound, s.tamanho, (s.upper_bound IS NOT NULL AND s.upper_bound <= v_cutoff)
    FROM (
      SELECT c.relname::text AS relname,
             (regexp_match(pg_get_expr(c.relpartbound, c.oid), $re$TO \('([0-9]{4}-[0-9]{2}-[0-9]{2})$re$))[1]::date AS upper_bound,
             pg_total_relation_size(c.oid) AS tamanho
      FROM pg_class parent
      JOIN pg_namespace n ON n.oid = parent.relnamespace
      JOIN pg_inherits i ON i.inhparent = parent.oid
      JOIN pg_class c ON c.oid = i.inhrelid
      WHERE n.nspname = 'public' AND parent.relname = p_table
        AND pg_get_expr(c.relpartbound, c.oid) NOT ILIKE '%DEFAULT%'
    ) s
    ORDER BY s.upper_bound NULLS LAST, s.relname;
END;
$function$
