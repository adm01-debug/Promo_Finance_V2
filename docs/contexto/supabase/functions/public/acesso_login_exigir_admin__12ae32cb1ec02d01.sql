CREATE OR REPLACE FUNCTION public.acesso_login_exigir_admin()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is not null and not public.acesso_tem_papel('admin', 'acesso') then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
end;
$function$
