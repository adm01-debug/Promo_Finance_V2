CREATE OR REPLACE FUNCTION public.marcacoes_tributarias(_empresa_ids uuid[])
 RETURNS TABLE(empresa_id uuid, tipo text, dados jsonb, marcado_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  WITH escopo AS (
    SELECT e AS id, 'Config change for empresa ' || e::text AS rotulo
      FROM unnest(_empresa_ids) AS e
     WHERE public.empresa_acessivel(e)
  ), trilha AS (
    SELECT a.user_id, a.action, a.table_name, a.details, a.new_data, a.created_at
      FROM public.audit_logs a
    UNION ALL
    SELECT h.user_id, h.action, h.table_name, h.details, h.new_data, h.created_at
      FROM public.audit_logs_arquivo h
  )
  SELECT s.id, t.action::text, t.new_data -> 'novo', t.created_at
    FROM trilha t
    JOIN escopo s ON t.details::text = s.rotulo
   WHERE t.table_name = 'config_change'
     AND t.action IN ('achado_auditoria_resolvido', 'divergencia_tributaria_justificada')
     AND EXISTS (
       SELECT 1 FROM public.user_roles r
        WHERE r.user_id = t.user_id
          AND r.role::text IN ('admin', 'financeiro', 'operacional')
     )
   ORDER BY t.created_at;
$function$
