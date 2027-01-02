CREATE OR REPLACE FUNCTION public.tarefas_ficha_sem_hora(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_em  timestamptz;
  v_dia date;
begin
  -- Aqui dentro, e não no declare: erro no declare não passa pelo exception abaixo.
  v_em := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  v_dia := public.tarefas_dia_sem_hora(v_em);
  if v_dia is null or not (p_tipo = 'colaborador.desligado' or lower(btrim(coalesce(p_dados->>'status', ''))) = 'desligado'
                           or lower(btrim(coalesce(p_dados->>'ativo', ''))) = 'false') then
    return p_dados;
  end if;
  return p_dados || jsonb_build_object('atualizado_em', greatest(public.tarefas_hora_da_retirada(v_em),
    (select max(u.dp_atualizado_em) from public.acesso_usuario u
      where u.dp_colaborador_id = coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid
        and (u.dp_atualizado_em at time zone 'America/Sao_Paulo')::date = v_dia)));
exception when others then
  return p_dados;                                     -- data ruim não segura a retirada
end;
$function$
