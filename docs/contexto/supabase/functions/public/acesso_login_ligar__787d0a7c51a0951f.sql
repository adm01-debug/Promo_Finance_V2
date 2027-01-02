CREATE OR REPLACE FUNCTION public.acesso_login_ligar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.acesso_usuario%rowtype;
  d public.acesso_usuario%rowtype;
begin
  perform public.acesso_login_exigir_admin();
  if p_conta = auth.uid() or p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_ligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_pedido_por, '')), '') is null then
    raise exception 'diga_quem_pediu' using errcode = '22023';
  end if;
  select * into n from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if not found or not n.ativo then
    raise exception 'pessoa_inativa' using errcode = '22023';
  end if;
  if coalesce(n.auth_user_id, n.user_id) is not null then
    raise exception 'pessoa_ja_tem_login' using errcode = '22023';
  end if;
  if not public.acesso_login_vale(p_conta) then
    raise exception 'login_nao_confirmado' using errcode = '22023';
  end if;
  select * into d from public.acesso_usuario where coalesce(auth_user_id, user_id) = p_conta for update;
  if found and (d.ativo or d.situacao is distinct from 'desligado') then
    raise exception 'login_de_outra_pessoa' using errcode = '22023';
  end if;
  perform public.acesso_login_gravar(p_colaborador, p_conta, left(btrim(p_pedido_por), 200), left(p_motivo, 500), 'app');
end;
$function$
