CREATE OR REPLACE FUNCTION private.abrir_credito_de_sinal_cancelado_interno(p_conta_receber_id uuid, p_motivo text, p_criado_por uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := p_criado_por;
  v_titulo public.contas_receber%ROWTYPE;
  v_recebido numeric(15,2);
  v_nome text;
  v_existente public.creditos_sinal%ROWTYPE;
  v_credito public.creditos_sinal%ROWTYPE;
BEGIN
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;

  -- A trava serializa dois cancelamentos simultâneos do mesmo título.
  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = v_titulo.id FOR UPDATE;

  SELECT * INTO v_existente FROM public.creditos_sinal
   WHERE conta_receber_id = v_titulo.id;
  IF FOUND THEN
    RETURN jsonb_build_object('credito_id', v_existente.id, 'repetido', true,
                              'valor', v_existente.valor, 'cliente_id', v_existente.cliente_id,
                              'pedido_numero', v_existente.pedido_numero);
  END IF;

  -- Antes da compra o sinal é DEVOLVIDO, não vira crédito (registrar_devolucao_sinal).
  IF NOT private.compra_ja_ocorreu(v_titulo.pedido_numero) THEN
    RAISE EXCEPTION 'cancelamento_antes_da_compra' USING ERRCODE = '23514',
      DETAIL = 'Antes da compra o sinal é devolvido: use a devolução de sinal.';
  END IF;

  v_recebido := CASE WHEN v_titulo.status IN ('pago', 'recebido')
                     THEN COALESCE(NULLIF(v_titulo.valor_recebido, 0), v_titulo.valor)
                     ELSE COALESCE(v_titulo.valor_recebido, 0) END;
  IF v_recebido <= 0 THEN
    RETURN jsonb_build_object('credito_id', null, 'valor', 0, 'repetido', false,
                              'motivo_sem_credito', 'sem_sinal_pago');
  END IF;

  v_nome := COALESCE(
    NULLIF(btrim(v_titulo.cliente_nome), ''),
    (SELECT COALESCE(NULLIF(btrim(c.nome_fantasia), ''), NULLIF(btrim(c.razao_social), ''), c.nome)
       FROM public.clientes c WHERE c.id = v_titulo.cliente_id),
    'Cliente não identificado');

  INSERT INTO public.creditos_sinal
    (empresa_id, cliente_id, cliente_nome, pedido_numero, conta_receber_id, valor, motivo, criado_por)
  VALUES (v_titulo.empresa_id, v_titulo.cliente_id, v_nome, v_titulo.pedido_numero, v_titulo.id,
          v_recebido, left(btrim(p_motivo), 2000), v_uid)
  ON CONFLICT (conta_receber_id) DO NOTHING
  RETURNING * INTO v_credito;

  IF v_credito.id IS NULL THEN
    -- Outra conexão ganhou a corrida: devolve o crédito que existe.
    SELECT * INTO v_credito FROM public.creditos_sinal WHERE conta_receber_id = v_titulo.id;
    RETURN jsonb_build_object('credito_id', v_credito.id, 'repetido', true,
                              'valor', v_credito.valor, 'cliente_id', v_credito.cliente_id,
                              'pedido_numero', v_credito.pedido_numero);
  END IF;

  RETURN jsonb_build_object('credito_id', v_credito.id, 'repetido', false,
                            'valor', v_credito.valor, 'cliente_id', v_credito.cliente_id,
                            'pedido_numero', v_credito.pedido_numero);
END
$function$
