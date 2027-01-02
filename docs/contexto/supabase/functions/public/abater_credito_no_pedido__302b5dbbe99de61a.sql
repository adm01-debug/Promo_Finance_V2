CREATE OR REPLACE FUNCTION public.abater_credito_no_pedido(p_credito_id uuid, p_pedido_numero text, p_chave_idempotencia text, p_valor_pedido numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_credito public.creditos_sinal%ROWTYPE;
  v_uso public.creditos_sinal_uso%ROWTYPE;
  v_limite numeric(15,2);
  v_saldo numeric(15,2);
  v_abate numeric(15,2);
  v_ja_abatido numeric(15,2);
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_pedido_numero, '')) = '' THEN
    RAISE EXCEPTION 'pedido_obrigatorio' USING ERRCODE = '23514';
  END IF;
  IF btrim(COALESCE(p_chave_idempotencia, '')) = '' THEN
    RAISE EXCEPTION 'chave_obrigatoria' USING ERRCODE = '23514',
      DETAIL = 'O abatimento precisa da chave da operação para não abater duas vezes.';
  END IF;
  IF p_valor_pedido IS NULL OR p_valor_pedido <= 0 THEN
    RAISE EXCEPTION 'valor_do_pedido_invalido' USING ERRCODE = '23514',
      DETAIL = 'Sem o valor do pedido o crédito seria consumido inteiro.';
  END IF;

  -- Repetição: a mesma chamada devolve exatamente o que aconteceu na primeira.
  SELECT * INTO v_uso FROM public.creditos_sinal_uso
   WHERE chave_idempotencia = p_chave_idempotencia;
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  -- Trava antes de ler o saldo.
  SELECT * INTO v_credito FROM public.creditos_sinal WHERE id = p_credito_id FOR UPDATE;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_credito.empresa_id) THEN
    RAISE EXCEPTION 'credito_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_credito.status = 'anulado' THEN
    RAISE EXCEPTION 'credito_anulado' USING ERRCODE = '23514';
  END IF;
  IF btrim(v_credito.pedido_numero) = btrim(p_pedido_numero) THEN
    RAISE EXCEPTION 'credito_do_proprio_pedido' USING ERRCODE = '23514',
      DETAIL = 'O crédito nasceu deste pedido cancelado: não se abate nele mesmo.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.contas_receber t
     WHERE t.empresa_id = v_credito.empresa_id
       AND btrim(t.pedido_numero) = btrim(p_pedido_numero)
       AND t.deleted_at IS NULL
       AND t.status <> 'cancelado'
       AND (t.cliente_id = v_credito.cliente_id
            OR (v_credito.cliente_id IS NULL AND btrim(t.cliente_nome) = btrim(v_credito.cliente_nome)))
  ) THEN
    RAISE EXCEPTION 'pedido_de_outro_cliente_ou_inexistente' USING ERRCODE = '23514',
      DETAIL = 'O crédito só abate em pedido ativo da mesma empresa e do mesmo cliente.';
  END IF;

  -- Mesmo crédito no mesmo pedido: já foi usado, devolve o uso existente.
  SELECT * INTO v_uso FROM public.creditos_sinal_uso
   WHERE credito_id = v_credito.id AND pedido_numero = btrim(p_pedido_numero);
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  v_saldo := v_credito.valor - v_credito.valor_usado;
  IF v_saldo <= 0 THEN
    RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', 0,
                              'saldo_depois', v_saldo, 'repetido', false);
  END IF;

  -- Trava por pedido (não só por crédito): dois créditos diferentes no mesmo
  -- pedido nunca somam mais que o valor do pedido.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_credito.empresa_id::text || ':' || btrim(p_pedido_numero), 0));
  SELECT COALESCE(sum(u.valor_usado), 0) INTO v_ja_abatido
    FROM public.creditos_sinal_uso u
    JOIN public.creditos_sinal c ON c.id = u.credito_id
   WHERE c.empresa_id = v_credito.empresa_id
     AND u.pedido_numero = btrim(p_pedido_numero);
  v_limite := LEAST(v_saldo, p_valor_pedido - v_ja_abatido);
  IF v_limite <= 0 THEN
    RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', 0,
                              'saldo_depois', v_saldo, 'repetido', false);
  END IF;

  INSERT INTO public.creditos_sinal_uso
    (credito_id, pedido_numero, chave_idempotencia, valor_usado, valor_pedido, saldo_depois, criado_por)
  VALUES (v_credito.id, btrim(p_pedido_numero), btrim(p_chave_idempotencia), v_limite, p_valor_pedido,
          v_saldo - v_limite, v_uid)
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING * INTO v_uso;

  IF v_uso.id IS NULL THEN
    -- Outra conexão registrou a mesma chave ao mesmo tempo: vale a dela.
    SELECT * INTO v_uso FROM public.creditos_sinal_uso
     WHERE chave_idempotencia = btrim(p_chave_idempotencia);
    RETURN jsonb_build_object('credito_id', v_uso.credito_id, 'valor_usado', v_uso.valor_usado,
                              'saldo_depois', v_uso.saldo_depois, 'repetido', true);
  END IF;

  UPDATE public.creditos_sinal
     SET valor_usado = v_credito.valor_usado + v_limite,
         status = CASE WHEN v_credito.valor_usado + v_limite >= v_credito.valor THEN 'usado' ELSE 'aberto' END
   WHERE id = v_credito.id;

  RETURN jsonb_build_object('credito_id', v_credito.id, 'valor_usado', v_limite,
                            'saldo_depois', v_saldo - v_limite, 'repetido', false);
END
$function$
