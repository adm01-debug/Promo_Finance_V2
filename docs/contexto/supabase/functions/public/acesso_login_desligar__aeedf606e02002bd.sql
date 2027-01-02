CREATE OR REPLACE FUNCTION public.acesso_login_desligar(p_colaborador uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_conta uuid;
begin
  perform public.acesso_login_exigir_admin();
  if p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_desligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then
    raise exception 'diga_o_motivo' using errcode = '22023';
  end if;
  select coalesce(auth_user_id, user_id) into v_conta from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if v_conta is null then
    raise exception 'pessoa_sem_login' using errcode = '22023';
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now() where colaborador_id = p_colaborador;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'desligou', null,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', v_conta), jsonb_build_object('motivo', left(btrim(p_motivo), 500)), 'app');
end;
$function$
