CREATE OR REPLACE FUNCTION public.acesso_ligar_logins(p_limite integer DEFAULT 200)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_n int := 0;
begin
  if not exists (select 1 from public.acesso_login_config where automatico) then
    return 0;
  end if;
  for v_id in select u.colaborador_id from public.acesso_usuario u
               join auth.users a on lower(btrim(a.email)) = lower(btrim(u.email))
              where u.ativo and u.colaborador_id is not null and coalesce(u.auth_user_id, u.user_id) is null
              order by u.atualizado_em limit p_limite loop
    if public.acesso_ligar_login(v_id) = 'ligado' then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$function$
