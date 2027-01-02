CREATE OR REPLACE FUNCTION public.tarefas_tirar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id   uuid := coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid;
  v_em   timestamptz;
  v_desligado boolean := p_tipo = 'colaborador.desligado' or lower(btrim(coalesce(p_dados->>'status', ''))) = 'desligado';
begin
  if v_id is null or not (v_desligado or lower(btrim(coalesce(p_dados->>'ativo', ''))) = 'false') then
    return false;
  end if;
  begin
    v_em := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  exception when others then
    v_em := null;                                     -- data ruim não segura a retirada
  end;
  -- Aviso mais velho que o último aplicado: a pessoa pode ter voltado depois dele.
  if exists (select 1 from public.acesso_usuario u where u.dp_colaborador_id = v_id and u.dp_atualizado_em > v_em) then
    return false;
  end if;
  update public.acesso_usuario set ativo = false, atualizado_em = now()
   where (dp_colaborador_id = v_id or colaborador_id = v_id) and ativo;
  if v_desligado then
    v_em := public.tarefas_hora_da_retirada(coalesce(v_em, public.tarefas_hora_do_fato(p_dados), now()));
    update public.acesso_papeis set ativo = false, atualizado_em = now(), origem_evento_id = p_evento_id, fato_em = v_em
     where colaborador_id = v_id and ativo and (fato_em is null or fato_em <= v_em);
    perform public.tarefas_marcar_papel_tirado(v_id, '#tudo', '#tudo', p_evento_id, v_em);
  end if;
  return true;
end;
$function$
