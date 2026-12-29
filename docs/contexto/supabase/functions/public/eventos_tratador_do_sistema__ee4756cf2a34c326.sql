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

  -- Cadastro de empresa e chave PIX: o dono é o Singu.
  if e.tipo in ('empresa.criada', 'empresa.atualizada', 'fornecedor.chave_pix.validada', 'fornecedor.chave_pix.bloqueada') then
    if coalesce(e.origem, '') not in ('singu', 'promo_singu') then
      raise exception '% de origem não aceita: %', e.tipo, coalesce(e.origem, '(vazia)');
    end if;
    v_ret := case when e.tipo like 'empresa.%' then private.singu_empresa(e.evento_id) else private.singu_chave_pix(e.evento_id) end;
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  if e.tipo in ('ocorrencia.aberta', 'ocorrencia.resolvida') then
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', private.processa_ocorrencia(e.evento_id));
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

  -- Regra do Finance (20261215120000), mantida: tipo que ninguem trata nao some, vira
  -- erro ABERTO e o evento espera para ser reprocessado. Quem diz se o tipo tem
  -- tratamento passa a ser o kit (`sem_tratador`, 0.23.0). Antes a conta era feita
  -- aqui pelo resultado vazio, e um tipo com regra ligada cuja condicao nao bateu
  -- (nada a fazer, corretamente) seria gravado como erro.
  if v_ret->>'sem_tratador' = 'true' then
    raise exception 'tipo_nao_tratado: %', e.tipo;
  end if;
  return v_ret;
end;
$function$
