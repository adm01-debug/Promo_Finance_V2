CREATE OR REPLACE FUNCTION public.can_access_saved_filter(p_user_id uuid, p_filter_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.saved_filters sf
    WHERE sf.id = p_filter_id
      AND (
        sf.user_id = p_user_id
        OR (
          sf.is_shared AND sf.empresa_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.user_empresas ue
            WHERE ue.empresa_id = sf.empresa_id AND ue.user_id = p_user_id AND ue.ativo = true
          )
          AND EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = p_user_id AND ur.role::text = ANY (sf.shared_with_roles)
          )
        )
      )
  )
$function$
