CREATE OR REPLACE FUNCTION private.encerrar_compra(p_evento_id uuid, p_oc uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_antes public.compras_encerradas%ROWTYPE;
  v_total numeric;
  v_final numeric;
  v_faltante numeric;
  v_itens jsonb;
BEGIN
  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  IF COALESCE(i.origem, '') NOT IN ('supply', 'promo_supply') THEN
    RAISE EXCEPTION 'compra.encerrada de origem não aceita: %', COALESCE(i.origem, '(vazia)');
  END IF;
  v_total := private.numero_ou_zero(i.dados ->> 'quantidade_total');
  v_final := private.numero_ou_zero(i.dados ->> 'quantidade_final');
  v_itens := CASE WHEN jsonb_typeof(i.dados -> 'itens') = 'array' AND i.dados -> 'itens' <> '[]'::jsonb THEN i.dados -> 'itens' END;
  IF v_total IS NULL OR v_final IS NULL OR v_total <= 0 OR v_final > v_total
     OR i.dados ->> 'quantidade_final' !~ '^[0-9]+([.][0-9]+)?$' THEN
    RAISE EXCEPTION 'compra.encerrada: quantidade_total e quantidade_final inválidas (% de %)',
      i.dados ->> 'quantidade_final', i.dados ->> 'quantidade_total';
  END IF;
  IF NULLIF(btrim(i.dados ->> 'motivo'), '') IS NULL THEN
    RAISE EXCEPTION 'compra.encerrada sem motivo';
  END IF;
  IF v_itens IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) x
                WHERE (x ->> 'quantidade_comprada') !~ '^[0-9]+([.][0-9]+)?$' OR (x ->> 'quantidade_aceita') !~ '^[0-9]+([.][0-9]+)?$'
                   OR (x ->> 'preco_unitario') !~ '^[0-9]+([.][0-9]+)?$'
                   OR x ->> 'quantidade_comprada' IS NULL OR x ->> 'quantidade_aceita' IS NULL OR x ->> 'preco_unitario' IS NULL
                   OR (x ->> 'quantidade_aceita')::numeric > (x ->> 'quantidade_comprada')::numeric)
       OR (SELECT (sum((x ->> 'quantidade_comprada')::numeric), sum((x ->> 'quantidade_aceita')::numeric))
             FROM jsonb_array_elements(v_itens) x) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra.encerrada: os itens não fecham com % de %', v_final, v_total;
    END IF;
    SELECT sum(((x ->> 'quantidade_comprada')::numeric - (x ->> 'quantidade_aceita')::numeric) * (x ->> 'preco_unitario')::numeric)
      INTO v_faltante FROM jsonb_array_elements(v_itens) x;
  ELSIF i.dados ->> 'preco_unitario' ~ '^[0-9]+([.][0-9]+)?$' THEN
    v_faltante := (v_total - v_final) * (i.dados ->> 'preco_unitario')::numeric;
  END IF;

  IF COALESCE(private.quantidade_da_compra(p_oc), 0) > 0 AND private.quantidade_da_compra(p_oc) <> v_total THEN
    RAISE EXCEPTION 'compra.encerrada fala de % peças, e o pedido de pagamento desta compra, de %',
      v_total, private.quantidade_da_compra(p_oc);
  END IF;

  -- O preço é o do pedido de pagamento já registrado. Só frete e outros custos ficam por cima das peças.
  IF (SELECT sum(p.valor_solicitado) FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = p_oc) + 0.01
     < COALESCE((SELECT sum((x ->> 'quantidade_comprada')::numeric * (x ->> 'preco_unitario')::numeric) FROM jsonb_array_elements(v_itens) x),
                CASE WHEN i.dados ->> 'preco_unitario' ~ '^[0-9]+([.][0-9]+)?$' THEN v_total * (i.dados ->> 'preco_unitario')::numeric END) THEN
    RAISE EXCEPTION 'compra.encerrada com preço maior que o do pedido de pagamento já registrado';
  END IF;

  INSERT INTO public.compras_encerradas
    (supply_pedido_compra_id, evento_id, compra_numero, quantidade_total, quantidade_final, motivo, valor_faltante, encerrada_em)
  VALUES (p_oc, p_evento_id, NULLIF(btrim(i.dados ->> 'compra_numero'), ''), v_total, v_final,
          btrim(i.dados ->> 'motivo'), round(v_faltante, 2), COALESCE(i.ocorrido_em, now()))
  -- Encerramento que ainda não mexeu em valor pode ser corrigido por um mais novo.
  ON CONFLICT (supply_pedido_compra_id) DO UPDATE SET evento_id = excluded.evento_id, compra_numero = excluded.compra_numero,
    quantidade_total = excluded.quantidade_total, quantidade_final = excluded.quantidade_final, motivo = excluded.motivo,
    valor_faltante = excluded.valor_faltante, encerrada_em = excluded.encerrada_em
    WHERE compras_encerradas.aplicada_em IS NULL AND excluded.encerrada_em >= compras_encerradas.encerrada_em;
  IF NOT FOUND THEN
    SELECT * INTO v_antes FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc;
    IF (v_antes.quantidade_total, v_antes.quantidade_final) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra já encerrada com % de %; chegou outro encerramento com % de %',
        v_antes.quantidade_final, v_antes.quantidade_total, v_final, v_total;
    END IF;
  END IF;
  PERFORM private.aplica_encerramento(p_oc);
END
$function$
