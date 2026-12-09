CREATE OR REPLACE FUNCTION public.admin_tabelas_particionadas()
 RETURNS TABLE(tabela text, particoes integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT parent.relname::text, count(i.inhrelid)::integer
    FROM pg_class parent
    JOIN pg_namespace n ON n.oid = parent.relnamespace
    LEFT JOIN pg_inherits i ON i.inhparent = parent.oid
    WHERE n.nspname = 'public' AND parent.relkind = 'p'
    GROUP BY parent.relname
    ORDER BY parent.relname;
END;
$function$
