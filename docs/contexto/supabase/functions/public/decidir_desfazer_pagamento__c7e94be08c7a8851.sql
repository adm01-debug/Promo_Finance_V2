CREATE OR REPLACE FUNCTION public.decidir_desfazer_pagamento(p_pedido_id uuid, p_confirmar boolean, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  p public.pagamentos_desfeitos%ROWTYPE;
  m public.movimentacoes%ROWTYPE;
  v_impede jsonb;
  v_alcada numeric;
  v_estorno uuid;
BEGIN
  SELECT * INTO p FROM public.pagamentos_desfeitos x WHERE x.id = p_pedido_id FOR UPDATE;
  IF v_uid IS NULL OR p.id IS NULL OR NOT public.empresa_acessivel(p.empresa_id) THEN
    RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '42501';
  END IF;
  IF p.status <> 'pendente' THEN
    RAISE EXCEPTION 'Este pedido já foi decidido' USING ERRCODE = '22023', DETAIL = p.status;
  END IF;
  IF p_confirmar IS NOT TRUE AND v_uid = p.pedido_por THEN
    UPDATE public.pagamentos_desfeitos SET status = 'cancelado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), '')
     WHERE id = p.id;
    RETURN jsonb_build_object('status', 'cancelado');
  END IF;

  -- Mesma ordem de travas do pagamento: a conta, depois o lançamento.
  PERFORM 1 FROM public.contas_pagar c WHERE c.id = p.conta_pagar_id FOR UPDATE;
  SELECT * INTO m FROM public.movimentacoes x WHERE x.id = p.movimentacao_id FOR UPDATE;
  IF v_uid = p.pedido_por THEN
    RAISE EXCEPTION 'Quem pediu não confirma' USING ERRCODE = '42501';
  END IF;
  IF v_uid = m.created_by THEN
    RAISE EXCEPTION 'Quem registrou o pagamento não confirma' USING ERRCODE = '42501';
  END IF;
  -- Desfazer pede a mesma alçada de pagar. Sem saber quem registrou, só a Diretora Financeira.
  v_alcada := private.valor_para_alcada(p.conta_pagar_id, p.valor, private.dia_do_lancamento(m.data_movimentacao));
  IF m.created_by IS NULL THEN
    v_alcada := GREATEST(v_alcada, private.alcada_limite_analista() + 0.01);
  END IF;
  IF NOT private.aprovador_na_alcada(v_uid, v_alcada) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format('R$ %s na alçada: até R$ %s decide o analista financeiro; acima, a Diretora Financeira.', v_alcada, private.alcada_limite_analista());
  END IF;

  IF p_confirmar IS NOT TRUE THEN
    IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
      RAISE EXCEPTION 'Escreva o motivo da recusa' USING ERRCODE = '22023';
    END IF;
    UPDATE public.pagamentos_desfeitos SET status = 'recusado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = btrim(p_motivo)
     WHERE id = p.id;
    RETURN jsonb_build_object('status', 'recusado');
  END IF;

  v_impede := private.impedimento_desfazer(m.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede ->> 'motivo' USING ERRCODE = '22023', DETAIL = v_impede ->> 'codigo';
  END IF;

  PERFORM set_config('app.desfazer_pagamento', p.conta_pagar_id::text, true);
  -- Sai do vínculo ativo: o gatilho de sincronia recalcula o que resta pago na conta.
  UPDATE public.movimentacoes SET conta_pagar_desfeita_id = conta_pagar_id, conta_pagar_id = NULL WHERE id = m.id;
  INSERT INTO public.movimentacoes
    (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, observacoes,
     categoria_id, centro_custo_id, created_by, estorno_de)
  VALUES (m.empresa_id, m.conta_bancaria_id, 'entrada', m.valor, m.data_movimentacao,
          left('Pagamento desfeito: ' || COALESCE(m.descricao, ''), 255), 'estorno', p.motivo,
          m.categoria_id, m.centro_custo_id, v_uid, m.id)
  RETURNING id INTO v_estorno;
  UPDATE public.contas_pagar c
     SET data_pagamento = (SELECT max(x.data_movimentacao)::date FROM public.movimentacoes x
                            WHERE x.conta_pagar_id = c.id AND x.tipo = 'saida' AND x.deleted_at IS NULL)
   WHERE c.id = p.conta_pagar_id;
  -- A aprovação valia para o pagamento que foi desfeito.
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado', aprovado_por = NULL,
         motivo_rejeicao = 'O pagamento desta conta foi desfeito: peça nova aprovação.'
   WHERE s.conta_pagar_id = p.conta_pagar_id AND s.status IN ('pendente', 'aprovado');
  PERFORM set_config('app.desfazer_pagamento', '', true);

  UPDATE public.pagamentos_desfeitos
     SET status = 'confirmado', decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), ''), estorno_id = v_estorno
   WHERE id = p.id;
  RETURN jsonb_build_object('status', 'confirmado', 'estorno_id', v_estorno,
    'conta_status', (SELECT c.status FROM public.contas_pagar c WHERE c.id = p.conta_pagar_id));
END
$function$
