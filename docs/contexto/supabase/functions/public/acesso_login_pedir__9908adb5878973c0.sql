CREATE OR REPLACE FUNCTION public.acesso_login_pedir(p_recado text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception 'sem_login' using errcode = '42501';
  end if;
  if exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = auth.uid()) then
    return 'ja_ligada';
  end if;
  insert into public.acesso_login_pedidos (conta, recado) values (auth.uid(), left(nullif(btrim(p_recado), ''), 500))
  on conflict (conta) do update set recado = excluded.recado, pedido_em = now(), atendido_em = null, atendido_por = null;
  return 'pedido';
end;
$function$
