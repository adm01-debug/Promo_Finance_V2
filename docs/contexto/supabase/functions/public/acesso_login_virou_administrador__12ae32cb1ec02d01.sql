CREATE OR REPLACE FUNCTION public.acesso_login_virou_administrador()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_conta uuid;
begin
  if not new.ativo or new.papel not in ('admin', '*') or new.valido_ate <= now() then
    return null;
  end if;
  select coalesce(u.auth_user_id, u.user_id) into v_conta
    from public.acesso_usuario u where u.colaborador_id = new.colaborador_id for update;
  if v_conta is null
     or (select a.origem from public.acesso_auditoria a
          where a.entidade = 'acesso_login' and a.entidade_id = new.colaborador_id::text and a.acao = 'ligou'
          order by a.id desc limit 1) is distinct from 'automatico' then
    return null;
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where colaborador_id = new.colaborador_id;
  perform public.acesso_auditar('acesso_login', new.colaborador_id::text, 'desligou', null,
    jsonb_build_object('colaborador_id', new.colaborador_id, 'conta', v_conta),
    jsonb_build_object('motivo', 'recebeu papel de administrador: uma pessoa precisa confirmar o login'), 'automatico');
  return null;
end;
$function$
