CREATE OR REPLACE FUNCTION private.aplica_encerramento(p_oc uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  e public.compras_encerradas%ROWTYPE;
  r record;
  v_total numeric;
  v_empresa uuid;
  v_numero text;
  v_faltante numeric;
  v_resta numeric;
  v_nova numeric;
  v_conta numeric;
  v_recuperar numeric := 0;
  v_encerrada boolean;
  v_abatido numeric;
  v_antes numeric;
  v_cortado numeric;
  v_completar numeric;
  v_completar_antes numeric;
BEGIN
  -- Ninguém paga enquanto o valor muda. A conta primeiro, depois o encerramento: a mesma ordem do pagamento.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT * INTO e FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  -- Quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê.
  v_encerrada := FOUND AND e.quantidade_total = COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total);
  SELECT COALESCE(sum(o.abatido), 0) INTO v_abatido FROM private.ocorrencias_da_compra(p_oc) o;
  SELECT x.valor_a_recuperar, x.valor_a_completar INTO v_antes, v_completar_antes FROM public.compras_ajustes x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  IF NOT v_encerrada AND v_abatido = 0 AND v_antes IS NULL THEN
    RETURN;
  END IF;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(LEAST(p.valor_solicitado, c.valor + COALESCE(p.credito_abatido, 0)))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c)),
         sum(GREATEST((c.metadata ->> 'valor_antes_do_encerramento')::numeric - c.valor, 0))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
    INTO v_total, v_empresa, v_numero, v_resta, v_cortado
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = p_oc;
  IF v_total IS NULL THEN
    RETURN;   -- o pedido de pagamento ainda não chegou; aplica quando as parcelas nascerem
  END IF;
  -- Sem preço informado, o unitário é o total dividido pela quantidade comprada.
  -- Zero peças: nada é devido, nem o frete.
  v_faltante := CASE WHEN NOT v_encerrada THEN 0 WHEN e.quantidade_final = 0 THEN v_total
    ELSE LEAST(v_total, round(COALESCE(e.valor_faltante, v_total / e.quantidade_total * (e.quantidade_total - e.quantidade_final)), 2)) END;
  v_abatido := round(LEAST(v_abatido, v_total - v_faltante), 2);
  v_resta := v_total - v_faltante - v_abatido - COALESCE(v_resta, 0);

  FOR r IN
    SELECT p.*, c.valor AS conta_valor, COALESCE(c.valor_pago, 0) AS conta_paga,
           c.status = 'cancelado' AS conta_cancelada,
           -- Só sobe o que este ajuste baixou: valor mudado à mão depois fica como a pessoa deixou.
           CASE WHEN (c.metadata ->> 'valor_do_ajuste')::numeric = c.valor
                THEN (c.metadata ->> 'valor_antes_do_encerramento')::numeric ELSE c.valor END AS valor_antes
      FROM public.pagamento_solicitado_parcelas p
      JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
     WHERE p.supply_pedido_compra_id = p_oc
       AND (private.saldo_ajustavel(p, c) OR (c.status = 'cancelado' AND c.metadata ? 'valor_antes_do_encerramento'))
     ORDER BY p.parcela
  LOOP
    v_nova := LEAST(r.valor_solicitado, GREATEST(v_resta, 0));
    v_resta := v_resta - v_nova;
    v_conta := GREATEST(v_nova - COALESCE(r.credito_abatido, 0), r.conta_paga);
    v_recuperar := v_recuperar + GREATEST(v_conta + COALESCE(r.credito_abatido, 0) - v_nova, 0);
    -- Desconto que diminui devolve o valor, até o que a conta tinha antes do primeiro ajuste. Subiu, pede nova aprovação.
    IF v_conta > r.conta_valor THEN
      v_conta := GREATEST(LEAST(v_conta, r.valor_antes), r.conta_valor);
    END IF;
    IF v_conta <> r.conta_valor THEN
      IF r.conta_cancelada THEN
        PERFORM set_config('app.ajuste_da_compra', r.conta_pagar_id::text, true);
        UPDATE public.contas_pagar c SET status = 'pendente' WHERE c.id = r.conta_pagar_id;
        PERFORM set_config('app.ajuste_da_compra', '', true);
      END IF;
      UPDATE public.contas_pagar c
         SET valor = v_conta,
             status = CASE WHEN v_conta = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', COALESCE((c.metadata ->> 'valor_antes_do_encerramento')::numeric, r.conta_valor),
               'valor_do_ajuste', v_conta,
               'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
      -- Já saiu tudo o que era devido nela: a conta fecha. Sem aprovação valendo, fica como parcial, sem nada a pagar.
      IF v_conta > 0 AND v_conta <= r.conta_paga THEN
        BEGIN
          UPDATE public.contas_pagar c SET status = 'pago' WHERE c.id = r.conta_pagar_id;
        EXCEPTION WHEN insufficient_privilege THEN
          RAISE DEBUG 'conta % segue parcial: falta aprovação valendo', r.conta_pagar_id;
        END;
      END IF;
    END IF;
  END LOOP;

  v_recuperar := v_recuperar + GREATEST(-v_resta, 0);
  -- O desconto diminuiu depois que a parcela já tinha saído por menos: falta completar, e uma pessoa decide como.
  v_completar := LEAST(GREATEST(v_resta, 0), COALESCE(v_cortado, 0));
  v_numero := COALESCE(e.compra_numero, v_numero);
  INSERT INTO public.compras_ajustes AS x
    (supply_pedido_compra_id, empresa_id, compra_numero, valor_total, valor_faltante, valor_abatido, valor_a_pagar, valor_a_recuperar, valor_a_completar)
  VALUES (p_oc, v_empresa, v_numero, v_total, v_faltante, v_abatido, v_total - v_faltante - v_abatido, v_recuperar, v_completar)
  ON CONFLICT (supply_pedido_compra_id) DO UPDATE SET compra_numero = excluded.compra_numero, valor_total = excluded.valor_total,
    valor_faltante = excluded.valor_faltante, valor_abatido = excluded.valor_abatido, valor_a_pagar = excluded.valor_a_pagar,
    valor_a_recuperar = excluded.valor_a_recuperar, valor_a_completar = excluded.valor_a_completar, atualizado_em = now();
  IF v_encerrada THEN
    UPDATE public.compras_encerradas x
       SET empresa_id = v_empresa, compra_numero = v_numero, valor_total = v_total, valor_faltante = v_faltante,
           valor_a_pagar = v_total - v_faltante - v_abatido, valor_a_recuperar = v_recuperar, aplicada_em = COALESCE(x.aplicada_em, now())
     WHERE x.supply_pedido_compra_id = p_oc;
  END IF;

  IF v_recuperar > COALESCE(v_antes, 0) THEN
    PERFORM private.avisa_financeiro(v_empresa, p_oc, 'compra_encerrada', 'Valor a recuperar do fornecedor',
      format('Na compra %s, o que já saiu, contando PIX a caminho, passa do devido em R$ %s.', COALESCE(v_numero, ''),
             translate(to_char(v_recuperar, 'FM999,999,999,990.00'), ',.', '.,')));
  ELSIF v_recuperar = 0 AND v_antes > 0 THEN
    UPDATE public.alertas SET lido = true, status = 'resolvido' WHERE entidade_id::text = p_oc::text AND tipo = 'compra_encerrada';
  END IF;
  IF v_completar > COALESCE(v_completar_antes, 0) THEN
    PERFORM private.avisa_financeiro(v_empresa, p_oc, 'compra_a_completar', 'Falta completar o pagamento ao fornecedor',
      format('Na compra %s, o desconto diminuiu depois do pagamento. Faltam R$ %s para o fornecedor.', COALESCE(v_numero, ''),
             translate(to_char(v_completar, 'FM999,999,999,990.00'), ',.', '.,')));
  ELSIF v_completar = 0 AND v_completar_antes > 0 THEN
    UPDATE public.alertas SET lido = true, status = 'resolvido' WHERE entidade_id::text = p_oc::text AND tipo = 'compra_a_completar';
  END IF;
END
$function$
