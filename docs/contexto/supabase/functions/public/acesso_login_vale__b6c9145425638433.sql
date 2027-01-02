CREATE OR REPLACE FUNCTION public.acesso_login_vale(p_conta uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from auth.users a
                  where a.id = p_conta and a.email_confirmed_at is not null and a.deleted_at is null
                    and (a.banned_until is null or a.banned_until <= now()))
$function$
