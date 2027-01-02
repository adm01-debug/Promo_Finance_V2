CREATE OR REPLACE FUNCTION public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id      uuid := coalesce(nullif(p_dados->>'dp_colaborador_id', ''), nullif(p_dados->>'colaborador_id', ''))::uuid;
  v_sistema text := nullif(btrim(p_dados->>'sistema'), '');
  v_papel   text := nullif(btrim(p_dados->>'perfil'), '');
  v_fato    timestamptz := public.tarefas_hora_do_fato(p_dados);
  v_dia     date := public.tarefas_dia_sem_hora(v_fato);          -- 0.23.4: veio só a data
  v_em      timestamptz := coalesce(v_fato, now());
  v_tirado  timestamptz;
  v_duvida  boolean;
  v_n       int;
begin
  if coalesce(current_setting('promo_tarefas.remetente', true), '') <> 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501',
      hint = 'acesso.* só entra pelas funções de borda da 0.23.3, com a chave PROMO_EVENTOS_DE_DP';
  end if;
  if v_id is null or v_sistema is null or (p_tipo = 'acesso.provisionar' and v_papel is null) then
    raise exception 'acesso_sem_colaborador_sistema_ou_perfil' using errcode = '22023';
  end if;
  if p_dados->>'_historico' = 'true' then               -- 0.23.4: liberação antiga não pode voltar
    raise exception 'acesso_nao_vai_como_historico' using errcode = '22023';
  end if;
  if '#tudo' in (v_sistema, v_papel) then                 -- reservado para a marca de papel tirado
    raise exception 'acesso_nome_reservado' using errcode = '22023';
  end if;
  if p_tipo = 'acesso.provisionar' then
    -- `colaborador_id` e a pessoa (DP) e `auth_user_id`/`user_id` sao a conta desta
    -- aplicacao (E027). O papel e da pessoa, entao `acesso_papeis.colaborador_id`
    -- segue com o id do DP. A linha nasce pelo evento do DP (que traz e-mail e
    -- situacao); aqui so garantir que ela exista sem apagar o que ja veio.
    insert into public.acesso_usuario (colaborador_id, dp_colaborador_id, email)
    values (v_id, v_id, '') on conflict (colaborador_id) do
      update set dp_colaborador_id = coalesce(public.acesso_usuario.dp_colaborador_id, excluded.dp_colaborador_id);
    -- 0.23.3: liberação mais velha que a retirada (deste papel, do sistema todo ou da pessoa) não
    -- religa nada. Linha tirada antes desta versão não tem a hora do fato: vale a da gravação.
    -- 0.23.4: só religa a que for comprovadamente mais nova. Sem data, no mesmo instante ou no mesmo
    -- dia sem ganhar na hora, fica sem o papel, e quem administra recebe a tarefa de conferir.
    if v_dia is not null then
      v_em := v_dia::timestamp at time zone 'America/Sao_Paulo';
    end if;
    select max(coalesce(p.fato_em, p.atualizado_em)) into v_tirado from public.acesso_papeis p
     where p.colaborador_id = v_id and not p.ativo and p.sistema in (v_sistema, '#tudo') and p.papel in (v_papel, '#tudo');
    if v_tirado >= v_em or (v_tirado is not null and v_fato is null) then
      v_duvida := v_fato is null
        or (v_tirado at time zone 'America/Sao_Paulo')::date = (v_em at time zone 'America/Sao_Paulo')::date;
      if v_duvida then
        perform public.tarefas_avisar_acesso(p_evento_id, v_id, v_sistema, v_papel);
      end if;
      return jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'aplicado', false,
        'motivo', case when v_duvida then 'acesso_em_duvida' else 'evento_mais_velho' end);
    end if;
    insert into public.acesso_papeis as p (colaborador_id, sistema, papel, ativo, desde, valido_ate, origem_evento_id, fato_em)
    values (v_id, v_sistema, v_papel, true,
            nullif(p_dados #>> '{vigencia,inicio}', '')::timestamptz,
            nullif(p_dados #>> '{vigencia,fim}', '')::timestamptz, p_evento_id,
            case when v_fato is not null then v_em end)          -- sem data, qualquer retirada vence
    on conflict (colaborador_id, sistema, papel) do update set
      ativo = true, desde = excluded.desde, valido_ate = excluded.valido_ate,
      origem_evento_id = excluded.origem_evento_id, atualizado_em = now(), fato_em = excluded.fato_em
    where not p.ativo or p.fato_em is null or p.fato_em <= excluded.fato_em;
    get diagnostics v_n = row_count;
    return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'aplicado', v_n > 0,
      'motivo', case when v_n = 0 then 'evento_mais_velho' end));
  end if;
  -- 0.23.4: retirada sem hora vence a liberação do mesmo dia; empate também tira. Nos dois casos não
  -- dá para saber qual foi a última: fica sem o papel, com tarefa para conferir.
  v_em := public.tarefas_hora_da_retirada(v_em);
  select count(*) > 0, greatest(v_em, max(p.fato_em)) into v_duvida, v_em from public.acesso_papeis p
   where p.colaborador_id = v_id and p.sistema = v_sistema and (v_papel is null or p.papel = v_papel) and p.ativo
     and (p.fato_em = v_em or (p.fato_em at time zone 'America/Sao_Paulo')::date = v_dia);
  update public.acesso_papeis set ativo = false, atualizado_em = now(), origem_evento_id = p_evento_id, fato_em = v_em
   where colaborador_id = v_id and sistema = v_sistema and (v_papel is null or papel = v_papel) and ativo
     and (fato_em is null or fato_em <= v_em);
  get diagnostics v_n = row_count;
  perform public.tarefas_marcar_papel_tirado(v_id, v_sistema, coalesce(v_papel, '#tudo'), p_evento_id, v_em);
  if v_duvida then
    perform public.tarefas_avisar_acesso(p_evento_id, v_id, v_sistema, v_papel);
  end if;
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'revogados', v_n));
end;
$function$
