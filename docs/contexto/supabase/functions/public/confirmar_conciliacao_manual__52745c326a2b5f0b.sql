CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(p_transacao_id uuid, p_user_id uuid, p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid, p_ajuste_centavos numeric DEFAULT 0)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_empresa uuid;
  v_conta_bancaria uuid;
  v_data date;
  v_valor_transacao numeric;
  v_valor_titulo numeric;
  v_saldo_aberto numeric;
  v_ja_compensado numeric;
  v_diferenca numeric;
  v_tipo_mov text;
  c_tolerancia CONSTANT numeric := 0.01;
  v_automatico uuid;
  v_conciliada boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, cb.id, tb.data, abs(coalesce(tb.valor, 0))
    INTO v_empresa, v_conta_bancaria, v_data, v_valor_transacao
  FROM public.transacoes_bancarias tb
  JOIN public.contas_bancarias cb ON cb.id = tb.conta_bancaria_id
  WHERE tb.id = p_transacao_id;

  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'transacao_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_empresas ue
    WHERE ue.user_id = v_uid
      AND ue.empresa_id = v_empresa
      AND ue.ativo IS TRUE
  ) THEN
    RAISE EXCEPTION 'forbidden_empresa_access' USING ERRCODE = '42501';
  END IF;

  IF p_conta_pagar_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.contas_pagar cp
    WHERE cp.id = p_conta_pagar_id
      AND cp.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_pagar' USING ERRCODE = '42501';
  END IF;

  IF p_conta_receber_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.contas_receber cr
    WHERE cr.id = p_conta_receber_id
      AND cr.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_receber' USING ERRCODE = '42501';
  END IF;

  -- Um de cada vez, na mesma linha e na mesma conta: quem chega depois vê o que o outro fez.
  PERFORM 1 FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id FOR UPDATE;
  PERFORM 1 FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id FOR UPDATE;
  SELECT tb.status = 'confirmado' INTO v_conciliada FROM public.transacoes_bancarias tb WHERE tb.id = p_transacao_id FOR UPDATE;
  IF v_conciliada THEN
    -- Já ligada sozinha ao lançamento desta mesma conta: nada a fazer.
    IF EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.transacao_bancaria_id = p_transacao_id AND m.deleted_at IS NULL
                 AND (m.conta_pagar_id = p_conta_pagar_id OR m.conta_receber_id = p_conta_receber_id)) THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'Esta linha do extrato já foi conciliada' USING ERRCODE = 'P0001';
  END IF;
  -- O Asaas já lançou este pagamento ou recebimento: só liga os dois. Linha de outro banco é outro dinheiro.
  IF private.e_conta_asaas(v_conta_bancaria) THEN
    SELECT m.id INTO v_automatico FROM public.movimentacoes m
     WHERE (m.conta_pagar_id = p_conta_pagar_id OR m.conta_receber_id = p_conta_receber_id)
       AND m.ref_origem ~ '^(pix|cobranca):' AND m.origem <> 'conciliacao'
       AND m.transacao_bancaria_id IS NULL AND m.deleted_at IS NULL AND abs(m.valor - v_valor_transacao) <= c_tolerancia
     ORDER BY m.created_at LIMIT 1;
    IF FOUND THEN
      PERFORM private.liga_ao_extrato(v_automatico, p_transacao_id);
      UPDATE public.transacoes_bancarias SET confirmado_por = v_uid WHERE id = p_transacao_id;
      RETURN;
    END IF;
  END IF;

  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.valor,
           coalesce(cp.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;
  ELSIF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.valor,
           coalesce(cr.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;
  ELSE
    v_valor_titulo := v_valor_transacao;
  END IF;

  IF (p_conta_pagar_id IS NOT NULL OR p_conta_receber_id IS NOT NULL) THEN
    v_saldo_aberto := public.saldo_aberto_titulo(p_conta_pagar_id, p_conta_receber_id);

    IF v_saldo_aberto <= c_tolerancia THEN
      RAISE EXCEPTION 'conciliacao_titulo_sem_saldo' USING ERRCODE = 'P0001';
    END IF;

    v_diferenca := abs(v_valor_transacao - v_saldo_aberto);

    -- Aceita: diferença dentro de 1 centavo; ou diferença já registrada como
    -- compensação no título; ou ajuste explícito coerente com a diferença.
    IF v_diferenca > c_tolerancia
       AND abs(v_diferenca - abs(v_ja_compensado)) > c_tolerancia
       AND abs(v_diferenca - abs(coalesce(p_ajuste_centavos, 0))) > c_tolerancia THEN
      RAISE EXCEPTION
        'conciliacao_valor_divergente: transacao=% saldo_aberto=% diferenca=%',
        v_valor_transacao, v_saldo_aberto, v_diferenca
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.transacoes_bancarias
     SET status = 'confirmado',
         conciliada = true,
         data_confirmacao = now(),
         confirmado_por = v_uid
   WHERE id = p_transacao_id;

  -- O dinheiro entra no caixa como movimentacao vinculada ao titulo, pelo valor
  -- QUE A TRANSACAO MOVIMENTOU; fn_sync_valor_pago_movimentacao deriva
  -- valor_pago/valor_recebido, data e status (parcial x pago/recebido) somando
  -- o que ja foi pago antes.
  IF p_conta_pagar_id IS NOT NULL THEN
    UPDATE public.contas_pagar
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_pagar_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_pagar_id = p_conta_pagar_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'entrada'
      ELSE 'saida'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_pagar_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_pagar_id, 'conciliacao', v_uid
    );

    -- O estorno só existe para fechar titulo baixado a mais: ele zera o saldo
    -- em aberto, então o titulo vira "pendente" e nunca "parcial".
    IF v_tipo_mov = 'entrada'
       AND public.saldo_aberto_titulo(p_conta_pagar_id, NULL) <= c_tolerancia THEN
      UPDATE public.contas_pagar
         SET status = 'pendente', data_pagamento = NULL
       WHERE id = p_conta_pagar_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_receber_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_receber_id = p_conta_receber_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'saida'
      ELSE 'entrada'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_receber_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_receber_id, 'conciliacao', v_uid
    );

    IF v_tipo_mov = 'saida'
       AND public.saldo_aberto_titulo(NULL, p_conta_receber_id) <= c_tolerancia THEN
      UPDATE public.contas_receber
         SET status = 'pendente', data_recebimento = NULL
       WHERE id = p_conta_receber_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;
END
$function$
