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
BEGIN
  -- Ninguém paga enquanto o valor muda. A conta primeiro, depois o encerramento: a mesma ordem do pagamento.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT * INTO e FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  IF NOT FOUND OR e.quantidade_total <> COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total) THEN
    RETURN;   -- quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê
  END IF;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(LEAST(p.valor_solicitado, c.valor + COALESCE(p.credito_abatido, 0)))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
    INTO v_total, v_empresa, v_numero, v_resta
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = p_oc;
  IF v_total IS NULL THEN
    RETURN;   -- o pedido de pagamento ainda não chegou; aplica quando as parcelas nascerem
  END IF;
  -- Sem preço informado, o unitário é o total dividido pela quantidade comprada.
  v_faltante := LEAST(v_total, round(COALESCE(e.valor_faltante,
    v_total / e.quantidade_total * (e.quantidade_total - e.quantidade_final)), 2));
  v_resta := v_total - v_faltante - COALESCE(v_resta, 0);

  FOR r IN
    SELECT p.*, c.valor AS conta_valor, COALESCE(c.valor_pago, 0) AS conta_paga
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
    IF v_conta < r.conta_valor THEN
      UPDATE public.contas_pagar c
         SET valor = v_conta,
             status = CASE WHEN v_conta = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', COALESCE((c.metadata ->> 'valor_antes_do_encerramento')::numeric, r.conta_valor),
               'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
      -- Já saiu tudo o que era devido nela: a conta fecha. Sem aprovação valendo, fica como parcial, sem nada a pagar.
      IF v_conta > 0 AND v_conta <= r.conta_paga THEN
        BEGIN
          UPDATE public.contas_pagar c SET status = 'pago' WHERE c.id = r.conta_pagar_id;
        EXCEPTION WHEN insufficient_privilege THEN
          NULL;
        END;
      END IF;
    END IF;
  END LOOP;

  v_recuperar := v_recuperar + GREATEST(-v_resta, 0);
  UPDATE public.compras_encerradas x
     SET empresa_id = v_empresa, compra_numero = COALESCE(x.compra_numero, v_numero),
         valor_total = v_total, valor_faltante = v_faltante, valor_a_pagar = v_total - v_faltante,
         valor_a_recuperar = v_recuperar, aplicada_em = COALESCE(x.aplicada_em, now())
   WHERE x.supply_pedido_compra_id = p_oc;

  IF v_recuperar > COALESCE(e.valor_a_recuperar, 0) THEN
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT u.user_id, v_empresa, 'compra_encerrada', 'Valor a recuperar do fornecedor',
           format('A compra %s foi encerrada com menos peças, e o que já saiu, contando PIX a caminho, passa do devido em R$ %s.',
                  COALESCE(e.compra_numero, v_numero, ''), translate(to_char(v_recuperar, 'FM999,999,999,990.00'), ',.', '.,')),
           'alta', p_oc, 'compra', '/aprovacoes'
      FROM public.user_empresas u
     WHERE u.empresa_id = v_empresa AND u.ativo
       AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = u.user_id AND ur.role IN ('admin', 'financeiro') AND ur.is_active);
  END IF;
END
$function$
