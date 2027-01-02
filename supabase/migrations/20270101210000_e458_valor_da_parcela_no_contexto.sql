-- E458 — o contexto do pagamento passa a entregar `valor`, a chave que as quatro
-- regras R-01 conferem (`valor > 0`). Única mudança sobre a função que está em
-- produção (20261226231000_tarefa_pagar_fornecedor.sql). Reaplicável.
-- Não cria tarefa para parcela cujo evento já passou.
-- Desfazer: supabase/volta/20270101210000_e458_valor_da_parcela_no_contexto.volta.sql

CREATE OR REPLACE FUNCTION private.tarefas_contexto_pagamento(p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c_uuid   constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_dados  jsonb := COALESCE(p_dados, '{}'::jsonb) || COALESCE(p_ids, '{}'::jsonb);
  v_psp    public.pagamento_solicitado_parcelas%ROWTYPE;
  v_forn   text;
  v_venc   date;
  v_valor  numeric;
  v_oc     numeric;
  v_dia    numeric;
BEGIN
  IF lower(COALESCE(v_dados ->> 'conta_pagar_id', '')) ~ c_uuid THEN
    SELECT * INTO v_psp FROM public.pagamento_solicitado_parcelas p
     WHERE p.conta_pagar_id = (v_dados ->> 'conta_pagar_id')::uuid;
  END IF;
  IF v_psp.id IS NULL
     AND lower(COALESCE(v_dados ->> 'supply_pedido_compra_id', '')) ~ c_uuid
     AND COALESCE(v_dados ->> 'parcela', '') ~ '^[0-9]{1,2}$' THEN
    SELECT * INTO v_psp FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (v_dados ->> 'supply_pedido_compra_id')::uuid
       AND p.parcela = (v_dados ->> 'parcela')::int;
  END IF;
  IF v_psp.id IS NULL THEN
    RETURN v_dados;                       -- não é parcela pedida pelo Supply
  END IF;

  SELECT f.razao_social INTO v_forn FROM public.fornecedores f WHERE f.id = v_psp.fornecedor_id;
  SELECT c.data_vencimento, c.valor INTO v_venc, v_valor
    FROM public.contas_pagar c WHERE c.id = v_psp.conta_pagar_id;

  -- Total da OC: o do pedido original. As parcelas entram uma a uma, então somar
  -- as já gravadas daria só a primeira quando a primeira tarefa nasce.
  SELECT CASE WHEN (i.dados #>> '{compra,valor_total}') ~ '^[0-9]+(\.[0-9]+)?$'
              THEN (i.dados #>> '{compra,valor_total}')::numeric END
    INTO v_oc
    FROM public.evento_inbox i WHERE i.evento_id = v_psp.evento_id;
  v_oc := COALESCE(v_oc, v_psp.valor_solicitado);

  -- Soma do dia do mesmo fornecedor (DD-43): uma vez por OC, pelo total do pedido.
  SELECT COALESCE(sum(t.total), 0) INTO v_dia
    FROM (SELECT DISTINCT ON (p.supply_pedido_compra_id)
                 CASE WHEN (i.dados #>> '{compra,valor_total}') ~ '^[0-9]+(\.[0-9]+)?$'
                      THEN (i.dados #>> '{compra,valor_total}')::numeric
                      ELSE p.valor_solicitado END AS total
            FROM public.pagamento_solicitado_parcelas p
            LEFT JOIN public.evento_inbox i ON i.evento_id = p.evento_id
           WHERE p.fornecedor_id = v_psp.fornecedor_id
             AND p.empresa_id = v_psp.empresa_id
             AND (p.criado_em AT TIME ZONE 'America/Sao_Paulo')::date
                 = (v_psp.criado_em AT TIME ZONE 'America/Sao_Paulo')::date
           ORDER BY p.supply_pedido_compra_id, p.parcela) t;

  RETURN v_dados || jsonb_strip_nulls(jsonb_build_object(
    'supply_pedido_compra_id', v_psp.supply_pedido_compra_id,
    'conta_pagar_id', v_psp.conta_pagar_id,
    'parcela', v_psp.parcela,
    'total_parcelas', v_psp.total_parcelas,
    'oc', COALESCE(NULLIF(btrim(v_psp.compra_numero), ''), v_psp.supply_pedido_compra_id::text),
    'fornecedor', COALESCE(NULLIF(btrim(v_forn), ''), 'fornecedor sem nome'),
    'gatilho', v_psp.gatilho,
    'liberada', v_psp.liberacao_status = 'liberada',
    'prioridade_supply', v_psp.prioridade,
    -- `valor` sem sufixo é o nome que as regras R-01 leem (`valor > 0`: parcela
    -- quitada pelo crédito do fornecedor não vira tarefa); os demais nomes ficam
    -- como estão. Sem esta chave a regra descartava toda parcela e nenhuma tarefa
    -- nascia no quadro Contas a Pagar.
    'valor', COALESCE(v_valor, v_psp.valor_solicitado),
    'valor_parcela', COALESCE(v_valor, v_psp.valor_solicitado),
    'valor_parcela_texto', replace(replace(replace(
        to_char(COALESCE(v_valor, v_psp.valor_solicitado), 'FM999,999,999,990.00'), ',', '#'), '.', ','), '#', '.'),
    'valor_oc', v_oc,
    'valor_alcada', GREATEST(v_oc, v_dia),
    -- Fim do expediente do dia do vencimento, em Brasília (régua da Parte 5.11).
    'vencimento', to_char(((v_venc + time '18:00') AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC',
                          'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'vencimento_data', to_char(v_venc, 'DD/MM/YYYY'),
    -- Colunas uuid da tarefa: a conta a pagar e a compra do Supply.
    'ref_tipo', 'conta_pagar',
    'ref_id', v_psp.conta_pagar_id,
    'compra_id', v_psp.supply_pedido_compra_id));
END
$function$;

REVOKE ALL ON FUNCTION private.tarefas_contexto_pagamento(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
