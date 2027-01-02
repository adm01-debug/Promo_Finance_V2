CREATE OR REPLACE FUNCTION public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.regras_tarefa%rowtype;
  v_chave text;
  v_id uuid;
  v_resp uuid;
  v_prazo timestamptz;
  v_criadas uuid[] := '{}';
  v_concluidas uuid[] := '{}';
  v_retidas jsonb := '[]'::jsonb;
  v_avisos jsonb := '[]'::jsonb;
  v_item jsonb;                                        -- dados desta tarefa (com `item`, na regra para_cada)
  v_coluna uuid;
  v_retida uuid;
  v_hint text;
  v_resultado jsonb;
  v_quem jsonb;
  v_aplicado jsonb;
  v_vagas jsonb := '[]'::jsonb;
  v_vagas_fechadas uuid[] := '{}';
  rb record;                                           -- tarefa_robos (criada na seção 8)
  v_robos jsonb := '[]'::jsonb;
  v_exec uuid;
  v_achou boolean;
  v_hora timestamptz := public.tarefas_hora_do_fato(p_dados);   -- 0.23.3
  v_adiantado uuid;
  v_ja_fechadas jsonb := '[]'::jsonb;
  v_fer_id text;                                       -- feriados.id no DP V3
  v_fer_data date;
  v_fer_uf text;
  v_fer_cidade text;
  v_so text[];                                         -- 0.23.3: só estes efeitos (os que falharam antes)
  v_falhas text[] := '{}';
  v_saiu boolean := false;
  v_foto record;                                       -- as listas antes do efeito, para desfazer com ele
  v_historico boolean := false;                        -- 0.23.4
begin
  if p_evento_id is null or coalesce(btrim(p_tipo), '') = '' then
    raise exception 'evento sem evento_id ou tipo' using errcode = '22023';
  end if;

  -- Trava 1: o mesmo evento_id só entra uma vez (repetido = nada a fazer).
  insert into public.tarefa_inbox (evento_id, tipo, origem, dados)
  values (p_evento_id, p_tipo, p_origem, coalesce(p_dados, '{}'::jsonb))
  on conflict (evento_id) do nothing;
  if not found then
    -- 0.23.0: o que ninguém tratou da primeira vez pode ser processado de novo.
    update public.tarefa_inbox set resultado = null
     where evento_id = p_evento_id and processado_em is null and resultado->>'sem_tratador' = 'true';
    if not found then
      -- 0.23.3: efeito que falhou antes é tentado de novo, e só ele, com o aviso como chegou.
      -- Sem a hora do fato, vale a de chegada: refeito agora, ele não pode vencer um mais novo.
      select i.tipo, i.origem, jsonb_build_object('_ocorrido_em', i.recebido_em) || i.dados into p_tipo, p_origem, p_dados
        from public.tarefa_inbox i where i.evento_id = p_evento_id for update;
      select array_agg(e.efeito) into v_so from public.tarefa_inbox_erros e
       where e.evento_id = p_evento_id and e.resolvido_em is null;
      if v_so is null then
        return jsonb_build_object('repetido', true, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb);
      end if;
      v_hora := public.tarefas_hora_do_fato(p_dados);
    end if;
  end if;

  -- 0.23.0: tipo que nada aqui usa fica guardado COM motivo e sem processado_em
  -- (tarefa_inbox_sem_tratador). Antes saía carimbado como processado, sem criar nada.
  if v_so is null and not public.tarefas_trata_tipo(p_tipo) then
    v_resultado := jsonb_build_object('repetido', false, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb,
                                      'sem_tratador', true);
    update public.tarefa_inbox set resultado = v_resultado where evento_id = p_evento_id;
    return v_resultado;
  end if;

  -- 0.23.3: um efeito não derruba o outro. Cada um roda no próprio bloco; o que falha é desfeito
  -- sozinho, fica em `tarefa_inbox_erros` e volta a ser tentado (tarefas_reprocessar_erros). Quem
  -- saiu perde o acesso primeiro. Aviso malformado (classe 22) continua recusado inteiro, para o
  -- remetente saber, menos se ele já tirou o acesso de alguém. acesso.* também é tudo ou nada: refeito
  -- depois, devolveria um papel já revogado.
  if p_tipo like 'colaborador.%' then
    p_dados := public.tarefas_ficha_sem_hora(p_tipo, p_dados);    -- 0.23.4
  end if;
  if v_so is null and p_tipo like 'colaborador.%' then
    v_saiu := public.tarefas_tirar_acesso(p_tipo, p_evento_id, p_dados);
  end if;

  if v_so is null or 'cadastro' = any (v_so) then
  begin
    -- Espelho do calendário do DP V3 (DD-89): o mesmo caminho assinado do inbox,
    -- com a trava 1 acima garantindo que o evento repetido não aplica duas vezes.
    if p_tipo in ('calendario.feriado.criado', 'calendario.feriado.alterado', 'calendario.feriado.removido') then
      if nullif(p_dados->>'data', '') is null then
        raise exception 'calendario_feriado_sem_data' using errcode = '22023';
      end if;
      -- Chave = id do feriado no DP: `ids.dp_feriado_id` do contrato (o inbox junta
      -- `ids` em `dados`); `feriado_id` é como o gatilho do DP manda hoje em `dados`.
      -- Sem id (evento antigo), a chave é a data + abrangência (uf, cidade).
      v_fer_id := coalesce(nullif(btrim(p_dados->>'dp_feriado_id'), ''), nullif(btrim(p_dados->>'feriado_id'), ''));
      v_fer_data := (p_dados->>'data')::date;
      v_fer_uf := nullif(btrim(p_dados->>'uf'), '');
      v_fer_cidade := nullif(btrim(p_dados->>'cidade'), '');
      if p_tipo = 'calendario.feriado.criado' then
        -- `criado` depois de `removido` do mesmo id reativa (removido_em volta a nulo).
        if v_fer_id is not null then
          update public.tarefa_feriados
             set data = v_fer_data, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                 uf = v_fer_uf, cidade = v_fer_cidade, removido_em = null, atualizado_em = now()
           where dp_feriado_id = v_fer_id;
          if not found then
            -- Linha antiga (sem id) do mesmo dia e lugar: é este feriado, ganha o id.
            update public.tarefa_feriados
               set dp_feriado_id = v_fer_id, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                   removido_em = null, atualizado_em = now()
             where dp_feriado_id is null and data = v_fer_data
               and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
               and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '');
          end if;
          if not found then
            insert into public.tarefa_feriados (dp_feriado_id, data, nome, origem, uf, cidade)
            values (v_fer_id, v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
            on conflict (dp_feriado_id) where dp_feriado_id is not null do update
              set data = excluded.data, nome = excluded.nome, origem = excluded.origem,
                  uf = excluded.uf, cidade = excluded.cidade, removido_em = null, atualizado_em = now();
          end if;
        else
          insert into public.tarefa_feriados (data, nome, origem, uf, cidade)
          values (v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
          on conflict (data, coalesce(lower(btrim(uf)), ''), coalesce(lower(btrim(cidade)), '')) where dp_feriado_id is null
          do update set nome = excluded.nome, origem = excluded.origem, removido_em = null, atualizado_em = now();
        end if;
      elsif p_tipo = 'calendario.feriado.alterado' then
        -- `alterado` regrava a linha daquele id (data, nome, origem, uf, cidade) e
        -- NÃO mexe em `removido_em`: feriado removido segue removido (só `criado`
        -- reativa). Sem id não há como saber qual linha mudou.
        if v_fer_id is null then
          raise exception 'calendario_feriado_alterado_sem_id' using errcode = '22023';
        end if;
        update public.tarefa_feriados
           set data = v_fer_data, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
               uf = v_fer_uf, cidade = v_fer_cidade, atualizado_em = now()
         where dp_feriado_id = v_fer_id;
        if not found then
          -- Id que o espelho não conhece (evento fora de ordem): a linha antiga
          -- (sem id) do dia e lugar de destino é este feriado e ganha o id, no
          -- estado em que está; sem ela, entra uma linha nova.
          update public.tarefa_feriados
             set dp_feriado_id = v_fer_id, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                 atualizado_em = now()
           where dp_feriado_id is null and data = v_fer_data
             and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
             and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '');
        end if;
        if not found then
          insert into public.tarefa_feriados (dp_feriado_id, data, nome, origem, uf, cidade)
          values (v_fer_id, v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
          on conflict (dp_feriado_id) where dp_feriado_id is not null do update
            set data = excluded.data, nome = excluded.nome, origem = excluded.origem,
                uf = excluded.uf, cidade = excluded.cidade, atualizado_em = now();
        end if;
        -- O feriado mudou para um dia e lugar onde já havia linha antiga (sem id):
        -- vale a linha com id; a antiga sai de cena por `removido_em`, nunca apagada.
        -- Só quando a linha com id está ativa — removida, ela não substitui ninguém.
        update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
         where dp_feriado_id is null and removido_em is null and data = v_fer_data
           and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
           and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '')
           and exists (select 1 from public.tarefa_feriados f
                        where f.dp_feriado_id = v_fer_id and f.removido_em is null);
      else
        -- Remoção nunca apaga: marca `removido_em` só no feriado daquele id.
        if v_fer_id is not null then
          update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
           where dp_feriado_id = v_fer_id and removido_em is null;
        end if;
        if v_fer_id is null
           or not exists (select 1 from public.tarefa_feriados f where f.dp_feriado_id = v_fer_id) then
          -- Id que o espelho não conhece (linha antiga, gravada sem id) ou evento
          -- antigo sem id: vale a linha sem id do mesmo dia e lugar. Evento sem id
          -- e sem lugar tira as linhas sem id do dia, como sempre foi.
          update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
           where dp_feriado_id is null and removido_em is null and data = v_fer_data
             and ((v_fer_id is null and v_fer_uf is null and v_fer_cidade is null)
               or (coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
                   and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '')));
        end if;
      end if;
    end if;

    -- Quem é quem (A-08..A-10), pelo mesmo caminho assinado e com a mesma trava 1:
    -- cargo, chefe e situação do DP; papéis do promo-acessos; dono da carteira do Singu.
    if p_tipo in ('colaborador.criado', 'colaborador.atualizado', 'colaborador.cargo.alterado', 'colaborador.desligado') then
      v_aplicado := public.tarefas_aplicar_colaborador(p_tipo, p_dados);
    elsif p_tipo like 'ferias.%' then
      v_aplicado := public.tarefas_aplicar_ferias(p_tipo, p_dados);
    elsif p_tipo in ('acesso.provisionar', 'acesso.revogar') then
      v_aplicado := public.tarefas_aplicar_acesso(p_tipo, p_evento_id, p_dados);
    elsif p_tipo = 'singu.carteira.transferida' then
      v_aplicado := public.tarefas_aplicar_carteira(p_evento_id, p_dados);
    end if;
  exception when others then
    if v_so is null and not v_saiu and (left(sqlstate, 2) = '22' or p_tipo like 'acesso.%') then
      raise;
    end if;
    v_aplicado := null;
    v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'cadastro', sqlerrm);
  end;
  end if;
  if (p_tipo like 'colaborador.%' or p_tipo like 'acesso.%' or p_tipo like 'ferias.%')
     and (v_so is null or 'papeis' = any (v_so)) then
    begin
      v_vagas_fechadas := public.tarefas_fechar_papeis_preenchidos(p_tipo);
    exception when others then
      v_vagas_fechadas := '{}';
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'papeis', sqlerrm);
    end;
  end if;

  -- 0.23.4: aviso de antes de este sistema passar a receber. O espelho acima já ficou em dia, pela hora
  -- do fato; pedido, regra e robô não rodam: não nasce tarefa de coisa velha e ninguém é avisado.
  -- O gatilho do próprio sistema na outbox não manda a marca: vale a que está gravada no aviso.
  v_historico := coalesce(p_dados->>'_historico', '') = 'true';
  if not v_historico and to_regclass('public.outbox') is not null then
    v_historico := exists (select 1 from public.outbox o where o.evento_id = p_evento_id and o.historico);
  end if;

  -- Pedido de outro sistema (A-20, robô "criar tarefa" de lá): tarefa.solicitada v1.
  -- O mesmo pedido (sistema_dono + solicitacao_id) vira uma tarefa só, mesmo com outro evento_id.
  if p_tipo = 'tarefa.solicitada' and not v_historico and (v_so is null or 'solicitada' = any (v_so)) then
  begin
    if nullif(btrim(p_dados->>'sistema_destino'), '') is null or nullif(btrim(p_dados->>'titulo'), '') is null
       or nullif(btrim(p_dados->>'solicitacao_id'), '') is null then
      raise exception 'tarefa_solicitada_incompleta' using errcode = '22023';
    end if;
    v_chave := 'solicitada:' || coalesce(p_dados->>'sistema_dono', p_origem) || ':' || (p_dados->>'solicitacao_id');
    if not exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave) then
      v_quem := public.tarefas_resolver_responsavel(
        case when public.tarefas_responsavel_valido(p_dados->'responsavel') then p_dados->'responsavel'
             else '{"tipo":"fila"}'::jsonb end,
        p_dados, p_dados->>'time_id');
      insert into public.tarefas (
        sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
        prazo, sla_horas_uteis, origem_evento, origem_evento_id, pedido_id, tarefa_mae_sistema, tarefa_mae_id,
        chave_idempotencia
      ) values (
        p_dados->>'sistema_destino', coalesce(nullif(p_dados->>'tipo', ''), 'solicitada'),
        left(p_dados->>'titulo', 300), p_dados->>'descricao',
        nullif(v_quem->>'colaborador_id', '')::uuid, v_quem->>'origem', p_dados->>'time_id', 'todo',
        case when p_dados->>'prioridade' in ('low', 'medium', 'high', 'urgent') then p_dados->>'prioridade' else 'medium' end,
        case when jsonb_typeof(p_dados->'prazo_horas_uteis') = 'number'
             then public.tarefas_prazo_horas_uteis(now(), (p_dados->>'prazo_horas_uteis')::numeric) end,
        case when jsonb_typeof(p_dados->'prazo_horas_uteis') = 'number' then (p_dados->>'prazo_horas_uteis')::numeric end,
        p_tipo, p_evento_id, nullif(p_dados->>'pedido_id', '')::uuid,
        p_dados->>'sistema_dono', nullif(p_dados->>'tarefa_mae_id', '')::uuid, v_chave
      )
      on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
      returning id into v_id;
      if v_id is not null then
        v_criadas := v_criadas || v_id;
      end if;
    end if;
  exception when others then
    if v_so is null and left(sqlstate, 2) = '22' then
      raise;
    end if;
    v_criadas := '{}';
    v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'solicitada', sqlerrm);
  end;
  end if;

  -- Regra que escreve {nome} no título usa o mesmo nome do espelho: o social, se houver (0.23.2).
  if p_tipo like 'colaborador.%' and p_dados ? 'nome' then
    p_dados := coalesce((
      select p_dados || jsonb_build_object('nome', u.nome)
        from public.acesso_usuario u
       where u.nome is not null
         and u.dp_colaborador_id = coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid
    ), p_dados);
  end if;

  -- Criar
  for r in select * from public.regras_tarefa where ativa and evento = p_tipo and not v_historico order by criado_em, id loop
    continue when v_so is not null and not ('criar:' || r.id) = any (v_so);
    select v_criadas as criadas, v_retidas as retidas, v_avisos as avisos, v_ja_fechadas as ja_fechadas, v_vagas as vagas into v_foto;
    begin
      -- 0.23.0: uma tarefa por elemento da lista (para_cada). Lista que não veio não pode
      -- passar calada: ex.: pedido.formalizado v1, que não traz itens.
      if r.para_cada is not null and coalesce(jsonb_typeof(public.tarefas_valor(p_dados, r.para_cada)), '') <> 'array' then
        v_avisos := v_avisos || jsonb_build_object('regra_id', r.id, 'motivo', 'lista_ausente', 'campo', r.para_cada);
      end if;
      for v_item in select d from public.tarefas_dados_por_item(r.para_cada, p_dados) as d loop
        continue when not public.tarefas_avaliar_condicao(r.condicao, v_item);
        v_chave := r.id::text || ':' || coalesce(nullif(public.tarefas_preencher_modelo(r.chave_negocio, v_item), ''), p_evento_id::text);
        -- O que abre e o que conclui podem chegar juntos, em duas conexões: um espera o outro.
        perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:fato:' || v_chave, 0));
        -- Mesmo fato já virou tarefa: nem resolve o responsável (o rodízio não anda à toa).
        continue when exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave);
        -- O fim deste fato já chegou, e é posterior a ele: não há o que fazer (0.23.3).
        select f.evento_id into v_adiantado from public.tarefa_fechamentos_adiantados f
         where f.regra_id = r.id and f.chave = v_chave and f.ocorrido_em >= v_hora;
        if found then
          v_ja_fechadas := v_ja_fechadas || jsonb_build_object('regra_id', r.id, 'evento_id', v_adiantado);
          continue;
        end if;
        -- A-08..A-10: fixo, campo, papel, chefe imediato, rodízio, carteira ou fila
        -- (e a distribuição do quadro, quando a regra manda para a fila).
        v_quem := public.tarefas_resolver_responsavel(r.responsavel, v_item, r.time_id, r.quadro_id);
        v_resp := nullif(v_quem->>'colaborador_id', '')::uuid;
        -- Prazo: data pronta no evento vence; senão, o prazo da regra (RB-005 · DD-89, §0.1).
        v_prazo := public.tarefas_prazo_da_regra(r, v_item);

        -- Trava 2: mesma chave de negócio por regra = mesma tarefa.
        -- A-05: coluna cheia não perde o fato nem trava o remetente: a tarefa nasce
        -- fora da coluna (coluna_id nulo, coluna_retida_id = a pedida) e entra em `retidas`.
        v_coluna := r.coluna_id;
        v_retida := null;
        loop
          begin
            insert into public.tarefas (
              sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, quadro_id, coluna_id, coluna_retida_id,
              status, prioridade, prazo, sla_horas_uteis, origem_evento, origem_evento_id,
              ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id,
              regra_id, conclusao, evento_conclusao, campos_travados, chave_idempotencia, origem_ocorrido_em
            ) values (
              r.sistema, r.tipo,
              public.tarefas_preencher_modelo(r.titulo_modelo, v_item),
              public.tarefas_preencher_modelo(r.descricao_modelo, v_item),
              v_resp, v_quem->>'origem', r.time_id, r.quadro_id, v_coluna, v_retida,
              coalesce((select c.status from public.tarefa_colunas c where c.id = r.coluna_id), 'todo'),
              r.prioridade, v_prazo, r.sla_horas_uteis, p_tipo, p_evento_id,
              v_item->>'ref_tipo',
              nullif(v_item->>'ref_id', '')::uuid, nullif(v_item->>'pedido_id', '')::uuid,
              nullif(v_item->>'item_id', '')::uuid, nullif(v_item->>'os_id', '')::uuid,
              nullif(v_item->>'compra_id', '')::uuid,
              r.id, r.conclusao, r.evento_conclusao, r.campos_travados, v_chave, v_hora
            )
            on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
            returning id into v_id;
            exit;
          exception when sqlstate 'P0001' then
            get stacked diagnostics v_hint = pg_exception_hint;
            if v_hint is distinct from 'coluna_cheia' or v_coluna is null then
              raise;
            end if;
            v_retida := v_coluna;
            v_coluna := null;
          end;
        end loop;
        if v_id is not null and v_retida is not null then
          v_retidas := v_retidas || jsonb_build_object('tarefa_id', v_id, 'coluna_id', v_retida, 'motivo', 'coluna_cheia');
        end if;

        if v_id is not null then
          insert into public.tarefa_checklist (tarefa_id, item, obrigatorio, posicao)
          select v_id, i->>'item', coalesce((i->>'obrigatorio')::boolean, false), (ord - 1)::int
            from jsonb_array_elements(r.checklist_modelo) with ordinality as t(i, ord);
          v_criadas := v_criadas || v_id;
          -- Papel vago (A-08): a tarefa fica na fila e o coordenador recebe (uma) "definir responsável".
          if v_quem ? 'papel_vago' then
            v_vagas := v_vagas || jsonb_build_object('tarefa_id', v_id, 'papel', v_quem->>'papel_vago',
              'vaga_tarefa_id', public.tarefas_abrir_papel_vago(v_quem->>'papel_vago', v_quem->>'escopo',
                                                                v_quem->>'sistema_papel', r.sistema, r.time_id, p_evento_id));
          end if;
        end if;
      end loop;
    exception when others then
      v_criadas := v_foto.criadas; v_retidas := v_foto.retidas; v_avisos := v_foto.avisos;
      v_ja_fechadas := v_foto.ja_fechadas; v_vagas := v_foto.vagas;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'criar:' || r.id, sqlerrm);
    end;
  end loop;

  -- Concluir (trava 3: tarefa já concluída ignora o evento repetido do mesmo fato).
  perform set_config('promo_tarefas.via_evento', 'sim', true);
  for r in select * from public.regras_tarefa where ativa and evento_conclusao = p_tipo and not v_historico order by criado_em, id loop
    continue when v_so is not null and not ('concluir:' || r.id) = any (v_so);
    select v_concluidas as concluidas into v_foto;
    begin
      continue when not public.tarefas_avaliar_condicao(r.condicao_conclusao, p_dados);   -- 0.23.0
      v_chave := nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), '');
      continue when v_chave is null;
      v_chave := r.id::text || ':' || v_chave;
      perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:fato:' || v_chave, 0));
      for v_id in
        update public.tarefas t
           set status = 'done',
               -- A-06: o fato que fechou a tarefa É o resultado (quem escreveu antes, fica).
               resultado = coalesce(nullif(btrim(t.resultado), ''), 'Concluída pelo evento ' || p_tipo)
         where t.regra_id = r.id
           and t.chave_idempotencia = v_chave
           and t.status not in ('done', 'cancelled')
           -- 0.23.3: fim atrasado, de antes do fato que abriu a tarefa, não a fecha.
           and (v_hora is null or t.origem_ocorrido_em is null or t.origem_ocorrido_em <= v_hora)
        returning t.id
      loop
        v_concluidas := v_concluidas || v_id;
      end loop;
      -- 0.23.3: o fim chegou e ainda não há tarefa: fica anotado para quando o começo chegar.
      if v_hora is not null and not exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave) then
        insert into public.tarefa_fechamentos_adiantados as f (regra_id, chave, evento_id, evento_tipo, ocorrido_em)
        values (r.id, v_chave, p_evento_id, p_tipo, v_hora)
        on conflict (regra_id, chave) do update
          set evento_id = excluded.evento_id, evento_tipo = excluded.evento_tipo,
              ocorrido_em = excluded.ocorrido_em, recebido_em = now()
          where excluded.ocorrido_em > f.ocorrido_em;
      end if;
    exception when others then
      v_concluidas := v_foto.concluidas;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'concluir:' || r.id, sqlerrm);
    end;
  end loop;
  perform set_config('promo_tarefas.via_evento', '', true);

  -- Mover por evento (A-22): robô com gatilho 'evento' acha a tarefa aberta da regra
  -- pela mesma chave de negócio e roda na hora (ex.: credito.decidido move o pedido
  -- para "Liberado"). O mesmo fato com outro evento_id não roda de novo (chave da
  -- execução); sem tarefa aberta, fica registrado "nada_a_mover" no resultado.
  for rb in select * from public.tarefa_robos x where x.ativo and x.gatilho = 'evento' and x.evento = p_tipo and not v_historico
             order by x.criado_em, x.id loop
    continue when v_so is not null and not ('robo:' || rb.id) = any (v_so);
    select v_robos as robos into v_foto;
    begin
      v_chave := nullif(public.tarefas_preencher_modelo(rb.chave_negocio, p_dados), '');
      v_achou := false;
      if v_chave is not null then
        for v_id in select t.id from public.tarefas t
                     where t.regra_id = rb.regra_id and t.chave_idempotencia = rb.regra_id::text || ':' || v_chave
                       and t.status not in ('done', 'cancelled') loop
          v_achou := true;
          v_exec := public.tarefas_robo_enfileirar(rb.id, rb.versao, v_id, 'evento',
            'robo:' || rb.id || ':' || v_id || ':evento:' || v_chave,
            jsonb_build_object('evento', p_dados, 'evento_id', p_evento_id, 'evento_tipo', p_tipo));
          v_robos := v_robos || case when v_exec is null
            then jsonb_build_object('robo_id', rb.id, 'tarefa_id', v_id, 'repetido', true)
            else jsonb_build_object('robo_id', rb.id, 'tarefa_id', v_id, 'execucao_id', v_exec,
                                    'status', public.tarefas_robo_executar(v_exec)) end;
        end loop;
      end if;
      if not v_achou then
        v_robos := v_robos || jsonb_build_object('robo_id', rb.id, 'nada_a_mover', true,
                                                 'motivo', case when v_chave is null then 'sem_chave' else 'sem_tarefa_aberta' end);
      end if;
    exception when others then
      v_robos := v_foto.robos;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'robo:' || rb.id, sqlerrm);
    end;
  end loop;

  v_resultado := jsonb_build_object('repetido', false,
                                    'criadas', to_jsonb(v_criadas),
                                    'concluidas', to_jsonb(v_concluidas));
  if jsonb_array_length(v_retidas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('retidas', v_retidas);
  end if;
  if jsonb_array_length(v_avisos) > 0 then
    v_resultado := v_resultado || jsonb_build_object('avisos', v_avisos);
  end if;
  if jsonb_array_length(v_ja_fechadas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('ja_fechadas', v_ja_fechadas);
  end if;
  if v_aplicado is not null then
    v_resultado := v_resultado || jsonb_build_object('aplicado', v_aplicado);
  end if;
  if jsonb_array_length(v_vagas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('papeis_vagos', v_vagas);
  end if;
  if cardinality(v_vagas_fechadas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('vagas_fechadas', to_jsonb(v_vagas_fechadas));
  end if;
  if jsonb_array_length(v_robos) > 0 then
    v_resultado := v_resultado || jsonb_build_object('robos', v_robos);
  end if;
  -- O texto do erro fica só na tabela: esta resposta volta para quem mandou.
  if cardinality(v_falhas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('efeitos_com_erro', to_jsonb(v_falhas));
  end if;
  if v_so is not null then
    -- Deu certo agora, ou a regra foi desligada nesse meio-tempo: não há mais o que refazer.
    update public.tarefa_inbox_erros set resolvido_em = now()
     where evento_id = p_evento_id and efeito = any (v_so) and not efeito = any (v_falhas);
    update public.tarefa_inbox
       set resultado = (coalesce(resultado, '{}'::jsonb) - 'efeitos_com_erro')
                       || jsonb_strip_nulls(jsonb_build_object('efeitos_com_erro', v_resultado->'efeitos_com_erro'))
                       || jsonb_build_object('refeito', v_resultado)
     where evento_id = p_evento_id;
    return v_resultado;
  end if;
  update public.tarefa_inbox set processado_em = now(), resultado = v_resultado where evento_id = p_evento_id;
  return v_resultado;
end;
$function$
