CREATE OR REPLACE FUNCTION public.user_role_in_empresa(_user_id uuid, _empresa_id uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT role FROM public.user_empresas
  WHERE user_id = _user_id AND empresa_id = _empresa_id AND ativo = true
    AND ((SELECT auth.role()) = 'service_role' OR _user_id = (SELECT auth.uid())
         OR (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) AND public.empresa_acessivel(_empresa_id)))
  LIMIT 1;
$function$
