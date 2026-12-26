CREATE OR REPLACE FUNCTION public.registrar_devolucao_sinal(p_conta_receber_id uuid, p_motivo text, p_data_prevista date DEFAULT CURRENT_DATE)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_base public.contas_receber%ROWTYPE;
  v_titulo record;
  v_valores jsonb := '{}'::jsonb;
  v_total numeric(15,2) := 0;
  v_abertos integer;
  v_nome text;
  v_conta uuid;
  v_devolucao uuid;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_base FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  -- Título inexistente e título de outra empresa respondem igual.
  IF NOT FOUND OR NOT public.empresa_acessivel(v_base.empresa_id) THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- Todos os títulos do pedido (ou só este, quando não há número de pedido).
  -- FOR UPDATE serializa dois registros simultâneos do mesmo pedido.
  FOR v_titulo IN
    SELECT r.id, r.cliente_id, r.cliente_nome,
           CASE WHEN r.status IN ('pago', 'recebido')
                THEN COALESCE(NULLIF(r.valor_recebido, 0), r.valor)
                ELSE COALESCE(r.valor_recebido, 0) END AS recebido
      FROM public.contas_receber r
     WHERE r.deleted_at IS NULL
       AND r.empresa_id = v_base.empresa_id
       AND (r.id = v_base.id
            OR (NULLIF(btrim(v_base.pedido_numero), '') IS NOT NULL
                AND r.pedido_numero = v_base.pedido_numero))
     ORDER BY r.id
       FOR UPDATE
  LOOP
    IF v_titulo.cliente_id IS DISTINCT FROM v_base.cliente_id
       OR (v_base.cliente_id IS NULL AND v_titulo.cliente_nome IS DISTINCT FROM v_base.cliente_nome) THEN
      RAISE EXCEPTION 'pedido_com_clientes_diferentes' USING ERRCODE = '23514',
        DETAIL = 'Há títulos com este número de pedido em clientes diferentes; corrija antes de devolver.';
    END IF;
    v_titulo.recebido := v_titulo.recebido - COALESCE((
      SELECT sum(t.valor)
        FROM public.devolucoes_sinal_titulos t
        JOIN public.devolucoes_sinal d ON d.id = t.devolucao_id
       WHERE t.conta_receber_id = v_titulo.id AND d.status <> 'anulada'), 0);
    IF v_titulo.recebido > 0 THEN
      v_valores := v_valores || jsonb_build_object(v_titulo.id::text, v_titulo.recebido);
      v_total := v_total + v_titulo.recebido;
    END IF;
  END LOOP;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'nada_a_devolver' USING ERRCODE = '23514',
      DETAIL = 'O pedido não tem valor recebido que ainda não esteja em devolução.';
  END IF;

  v_nome := COALESCE(
    NULLIF(btrim(v_base.cliente_nome), ''),
    (SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome)
       FROM public.clientes c WHERE c.id = v_base.cliente_id),
    'Cliente não identificado');

  INSERT INTO public.contas_pagar
    (descricao, valor, data_vencimento, data_emissao, status, empresa_id, user_id,
     fornecedor_nome, numero_documento, observacoes)
  VALUES (
    left('Devolução integral do sinal' || COALESCE(' — pedido ' || v_base.pedido_numero, '')
         || ' — ' || v_nome, 255),
    v_total, COALESCE(p_data_prevista, CURRENT_DATE), CURRENT_DATE, 'pendente', v_base.empresa_id, v_uid,
    v_nome, v_base.pedido_numero, 'Cancelamento: ' || left(btrim(p_motivo), 2000))
  RETURNING id INTO v_conta;

  INSERT INTO public.devolucoes_sinal
    (empresa_id, cliente_id, cliente_nome, pedido_numero, valor, motivo, conta_pagar_id, criado_por)
  VALUES (v_base.empresa_id, v_base.cliente_id, v_nome, v_base.pedido_numero, v_total,
          left(btrim(p_motivo), 2000), v_conta, v_uid)
  RETURNING id INTO v_devolucao;

  INSERT INTO public.devolucoes_sinal_titulos (devolucao_id, conta_receber_id, valor)
  SELECT v_devolucao, e.key::uuid, e.value::numeric FROM jsonb_each_text(v_valores) e;

  INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, detalhe, usuario_id)
  VALUES (v_devolucao, 'registrada', left(btrim(p_motivo), 2000), v_uid);

  -- Cobrança que continua em aberto: o Financeiro cancela em Contas a Receber,
  -- porque o boleto também precisa ser baixado no banco.
  SELECT count(*) INTO v_abertos FROM public.contas_receber r
   WHERE r.deleted_at IS NULL AND r.empresa_id = v_base.empresa_id
     AND NULLIF(btrim(v_base.pedido_numero), '') IS NOT NULL
     AND r.pedido_numero = v_base.pedido_numero
     AND r.status NOT IN ('pago', 'recebido', 'cancelado');

  RETURN jsonb_build_object('devolucao_id', v_devolucao, 'conta_pagar_id', v_conta,
                            'valor', v_total, 'titulos_em_aberto', v_abertos);
END
$function$
