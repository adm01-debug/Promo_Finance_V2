CREATE OR REPLACE FUNCTION private.sessao_da_api()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL
      OR COALESCE(
           NULLIF(current_setting('request.jwt.claim.role', true), ''),
           NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
           '') <> ''
$function$
