CREATE OR REPLACE FUNCTION public.eventos_tratador_do_sistema(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e         public.evento_inbox%rowtype;
  v_gatilho text;
  v_oc      uuid;
  v_n       integer;
  v_ret     jsonb;
begin
  select * into e from public.evento_inbox where evento_id = p_evento_id;
  if not found then
    raise exception 'evento % nao esta na caixa de entrada', p_evento_id using errcode = '22023';
  end if;

  if e.tipo = 'pagamento.solicitado' then
    if coalesce(e.origem, '') not in ('supply', 'promo_supply') then
      raise exception 'pagamento.solicitado de origem não aceita: %', coalesce(e.origem, '(vazia)');
    end if;
    v_ret := private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  v_gatilho := private.gatilho_do_evento(e.tipo);
  if v_gatilho is not null then
    v_oc := private.oc_do_evento(e.ids, e.dados);
    if v_oc is null then
      raise exception '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
    end if;
    -- Mesma trava por OC da criacao das parcelas (20261214100100): sem ela, um
    -- gatilho que confirma entre o EXISTS do pagamento e o INSERT da parcela
    -- liberava zero linhas e a parcela ficava presa.
    perform pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
    v_n := private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'gatilho', v_gatilho,
                              'parcelas_liberadas', v_n);
  end if;

  -- Mesma mescla do roteador do kit: os ids universais entram como campos de dados.
  v_ret := public.tarefas_processar_evento(
    e.evento_id, e.tipo, e.origem, coalesce(e.ids, '{}'::jsonb) || coalesce(e.dados, '{}'::jsonb));

  -- Regra do Finance (20261215120000), mantida: tipo que ninguem trata nao some.
  -- O modulo de tarefas devolve so {repetido, criadas, concluidas} vazios quando
  -- nenhuma regra, robo ou espelho usou o evento. Fora das familias que o modulo
  -- espelha sem devolver nada (feriado do DP, colaborador, acesso, carteira do
  -- Singu, tarefa pedida por outro sistema), isso e "tipo sem tratamento": a
  -- excecao faz o kit registrar o erro ABERTO e deixar processado_em nulo, para o
  -- evento ser reprocessado quando a regra existir.
  if not coalesce((v_ret->>'repetido')::boolean, false)
     and (v_ret - 'repetido' - 'criadas' - 'concluidas') = '{}'::jsonb
     and coalesce(jsonb_array_length(v_ret->'criadas'), 0) = 0
     and coalesce(jsonb_array_length(v_ret->'concluidas'), 0) = 0
     and e.tipo not like 'calendario.feriado.%'
     and e.tipo not like 'colaborador.%'
     and e.tipo not like 'acesso.%'
     and e.tipo not in ('singu.carteira.transferida', 'tarefa.solicitada') then
    raise exception 'tipo_nao_tratado: %', e.tipo;
  end if;
  return v_ret;
end;
$function$
