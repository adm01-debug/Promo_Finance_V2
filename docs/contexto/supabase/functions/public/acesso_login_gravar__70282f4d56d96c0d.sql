CREATE OR REPLACE FUNCTION public.acesso_login_gravar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text, p_origem text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_antes uuid;
begin
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where coalesce(auth_user_id, user_id) = p_conta and colaborador_id is distinct from p_colaborador
  returning colaborador_id into v_antes;
  update public.acesso_usuario set auth_user_id = p_conta, user_id = p_conta, atualizado_em = now()
   where colaborador_id = p_colaborador;
  update public.acesso_login_pedidos set atendido_em = now(), atendido_por = public.acesso_meu_colaborador_id()
   where conta = p_conta and atendido_em is null;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'ligou', null,
    case when v_antes is not null then jsonb_build_object('colaborador_id', v_antes) end,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', p_conta, 'pedido_por', p_pedido_por, 'motivo', p_motivo), p_origem);
end;
$function$
