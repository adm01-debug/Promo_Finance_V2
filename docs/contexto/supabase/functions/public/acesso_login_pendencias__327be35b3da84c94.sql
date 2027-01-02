CREATE OR REPLACE FUNCTION public.acesso_login_pendencias(p_ligadas boolean DEFAULT false)
 RETURNS TABLE(colaborador_id uuid, nome text, email text, motivo text, conta uuid, conta_email text, login_esta_com uuid, recado text, pedido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.acesso_login_exigir_admin();
  return query
  select u.colaborador_id, u.nome, u.email, s.motivo, s.conta, a.email::text, d.colaborador_id, p.recado, p.pedido_em
    from public.acesso_usuario u
    cross join lateral public.acesso_login_situacao(u.colaborador_id) s
    left join auth.users a on a.id = s.conta
    left join public.acesso_usuario d on coalesce(d.auth_user_id, d.user_id) = s.conta
    left join public.acesso_login_pedidos p on p.conta = s.conta and p.atendido_em is null
   where u.colaborador_id is not null and s.motivo <> 'pessoa_inativa' and (s.motivo = 'ja_ligada') = p_ligadas
  union all
  select null, null, null, 'login_sem_pessoa', p.conta, a.email::text, null, p.recado, p.pedido_em
    from public.acesso_login_pedidos p
    join auth.users a on a.id = p.conta
   where not p_ligadas and p.atendido_em is null
     and not exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = p.conta)
     and not exists (select 1 from public.acesso_usuario u where u.ativo and coalesce(u.auth_user_id, u.user_id) is null
                       and lower(btrim(u.email)) = lower(btrim(a.email)));
end;
$function$
