-- E273: pagamento.efetuado só sai de conta com aprovação na alçada vigente.
--
-- Por que: `registrar_comprovante_pagamento_pix` (20261216120000) é chamada quando a
-- transferência vira DONE e publica `pagamento.efetuado` sem conferir a aprovação.
-- A entrada confere (reservar_pix_fornecedor -> private.pagamento_fornecedor_aprovado),
-- mas a saída não: uma conta aprovada por R$ 4.000 e depois alterada para R$ 40.000
-- avisa o Supply que os R$ 40.000 foram pagos — o Supply cancela a OC e considera a
-- compra paga.
--
-- O que muda: uma conferência antes de publicar, com a mesma regra da reserva do PIX
-- (`private.pagamento_na_alcada` relê a solicitação na hora da confirmação). Sem
-- aprovação que cubra o valor, a transferência continua DONE e o comprovante continua
-- guardado; só o aviso ao Supply não sai (devolve `sem_aprovacao_na_alcada`).
--
-- O comprovante é guardado ANTES da conferência, de propósito: o dinheiro já saiu.
-- O que falta é decidir quem aprova (tela de aprovação), não perder a prova.
--
-- O resto do corpo é o texto que está no ar (pg_get_functiondef da produção), sem
-- tirar nem pôr nada: assinatura, autorização por role, validação do comprovante,
-- trava de duplicidade e idempotência continuam.
-- Volta em supabase/volta/20270101070000_e273_efetuado_confere_alcada.volta.sql.

-- 1b. Alçada não conta duas vezes a mesma ordem de compra.
--
-- Por que: `private.valor_para_alcada` soma, para a conta, (a) o valor pedido, (b) o
-- que já saiu para o mesmo recebedor e (c) o total da OC inteira. O item (b) já
-- contém o PIX que saiu desta mesma OC (é o mesmo dinheiro do item (c)) e as outras
-- parcelas da OC já são o resto do item (c). Numa OC de R$ 8.000 em duas parcelas de
-- R$ 4.000, o primeiro PIX já somava R$ 12.000: acima do teto de R$ 5.000 sem nada
-- errado ter acontecido, e a saída barrava pagamento que a entrada tinha aprovado.
--
-- O que muda: o item (b) só soma o que saiu em OUTRA conta do mesmo recebedor e,
-- no total da OC, só as ordens que ainda não saíram. O restante do cálculo
-- (quem soma, dia e semana, lastro, tolerância) fica como está no ar.
-- Volta em supabase/volta/20270101070000_e273_efetuado_confere_alcada.volta.sql.
CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT GREATEST(
    p_valor + COALESCE((SELECT sum(q.valor) FROM private.contas_que_somam(p_conta_pagar_id,
                           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date)) q
                         WHERE q.no_dia AND q.conta_pagar_id <> p_conta_pagar_id), 0),
    p_valor + COALESCE((SELECT sum(q.valor) FROM private.contas_que_somam(p_conta_pagar_id,
                           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date)) q
                         WHERE q.na_semana AND q.conta_pagar_id <> p_conta_pagar_id), 0),
    (SELECT COALESCE(sum(p.valor_solicitado), 0) FROM public.pagamento_solicitado_parcelas p
      WHERE p.supply_pedido_compra_id = (SELECT x.supply_pedido_compra_id FROM public.pagamento_solicitado_parcelas x
                                          WHERE x.conta_pagar_id = p_conta_pagar_id LIMIT 1)
        AND NOT EXISTS (SELECT 1 FROM public.asaas_transfers t
                         WHERE t.conta_pagar_id = p_conta_pagar_id
                           AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))))
$function$;

CREATE OR REPLACE FUNCTION public.registrar_comprovante_pagamento_pix(p_transferencia_id uuid, p_caminho text, p_mime text, p_tamanho_bytes integer, p_sha256 text, p_url_assinada text, p_url_expira_em timestamp with time zone, p_data_pagamento date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_t        record;
  v_psp      record;
  v_chave    text;
  v_evento   uuid;
  v_existente uuid;
  v_data     date;
  v_data_prev date;
BEGIN
  -- Autorização: só o servidor (edge com service_role). EXECUTE já é revogado de
  -- anon/authenticated abaixo; esta checagem cobre uma concessão futura por engano.
  IF COALESCE(auth.role(), 'service_role') <> 'service_role' THEN
    RAISE EXCEPTION 'registrar_comprovante_pagamento_pix é só do servidor' USING ERRCODE = '42501';
  END IF;

  IF p_caminho IS NULL OR btrim(p_caminho) = ''
     OR p_mime NOT IN ('application/pdf', 'image/png', 'image/jpeg')
     OR COALESCE(p_tamanho_bytes, 0) <= 0
     OR p_sha256 IS NULL OR p_sha256 !~ '^[0-9a-f]{64}$'
     OR p_url_assinada IS NULL OR btrim(p_url_assinada) = ''
     OR p_url_expira_em IS NULL OR p_url_expira_em <= now() THEN
    RAISE EXCEPTION 'Comprovante incompleto: precisa de caminho, tipo (PDF/PNG/JPEG), tamanho, SHA-256 e link assinado válido'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_t FROM public.asaas_transfers WHERE id = p_transferencia_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transferência % não existe', p_transferencia_id USING ERRCODE = 'P0002';
  END IF;
  IF v_t.status IS DISTINCT FROM 'DONE' THEN
    RAISE EXCEPTION 'Pagamento só é efetuado com a transferência confirmada pelo banco (status atual: %)',
      COALESCE(v_t.status, 'vazio') USING ERRCODE = '23514';
  END IF;

  -- O primeiro comprovante guardado vale; reprocessar não troca o arquivo já enviado ao Supply.
  IF v_t.comprovante_storage_path IS NULL THEN
    UPDATE public.asaas_transfers
       SET comprovante_storage_path = p_caminho,
           comprovante_sha256 = p_sha256,
           comprovante_mime = p_mime,
           comprovante_tamanho_bytes = p_tamanho_bytes,
           comprovante_guardado_em = now()
     WHERE id = v_t.id;
    v_t.comprovante_storage_path := p_caminho;
    v_t.comprovante_sha256 := p_sha256;
    v_t.comprovante_mime := p_mime;
    v_t.comprovante_tamanho_bytes := p_tamanho_bytes;
  END IF;

  IF v_t.pagamento_efetuado_evento_id IS NOT NULL THEN
    RETURN jsonb_build_object('emitido', false, 'motivo', 'ja_emitido',
                              'evento_id', v_t.pagamento_efetuado_evento_id);
  END IF;

  -- Só transferência que paga uma parcela pedida pelo Supply gera o evento.
  SELECT * INTO v_psp FROM public.pagamento_solicitado_parcelas WHERE conta_pagar_id = v_t.conta_pagar_id;
  IF v_t.conta_pagar_id IS NULL OR NOT FOUND THEN
    RETURN jsonb_build_object('emitido', false, 'motivo', 'sem_pedido_supply');
  END IF;

  v_data_prev := COALESCE(p_data_pagamento, (now() AT TIME ZONE 'America/Sao_Paulo')::date);

  -- A aprovação vale na hora da volta, não a de quando o PIX foi reservado:
  -- conta aumentada depois de aprovada não paga pelo valor novo sem nova alçada.
  IF NOT private.pagamento_na_alcada(v_t.conta_pagar_id, GREATEST(COALESCE(v_t.valor, 0), v_psp.valor_solicitado), v_data_prev) THEN
    RETURN jsonb_build_object('emitido', false, 'motivo', 'sem_aprovacao_na_alcada');
  END IF;

  v_chave := 'pagamento.efetuado:' || v_psp.parcela_chave;
  SELECT o.evento_id INTO v_existente FROM public.outbox o WHERE o.chave_unica = v_chave;
  IF v_existente IS NOT NULL THEN
    -- A parcela já foi anunciada por outra transferência: não anuncia de novo
    -- (pagamento em dobro precisa de olho humano, não de segundo evento).
    RETURN jsonb_build_object('emitido', false, 'motivo', 'parcela_ja_anunciada', 'evento_id', v_existente);
  END IF;

  v_data := v_data_prev;

  v_evento := private.finance_fato_publicar(
    'pagamento.efetuado', 'finance',
    jsonb_strip_nulls(jsonb_build_object(
      -- Exigidos pelo contrato v1.
      'parcela_numero', v_psp.parcela,
      'pagamento_id', v_t.id::text,
      'valor', COALESCE(v_t.valor, v_psp.valor_solicitado),
      'comprovante', p_url_assinada,
      'pago_em', (v_data::timestamp AT TIME ZONE 'America/Sao_Paulo'),
      -- O arquivo inteiro: o link assinado expira, isto não.
      'comprovante_arquivo', jsonb_build_object(
        'bucket', 'comprovantes-financeiro',
        'caminho', v_t.comprovante_storage_path,
        'mime_type', v_t.comprovante_mime,
        'tamanho_bytes', v_t.comprovante_tamanho_bytes,
        'sha256', v_t.comprovante_sha256,
        'url_assinada', p_url_assinada,
        'url_expira_em', p_url_expira_em
      ),
      -- Ids sem campo no contrato: viajam em dados, não em ids.
      'supply_pagamento_id', v_psp.supply_pagamento_id,
      'finance_transferencia_id', v_t.id,
      -- O que já ia antes, mantido.
      'idempotency_key', v_chave,
      'compra_numero', v_psp.compra_numero,
      'parcela', v_psp.parcela,
      'total_parcelas', v_psp.total_parcelas,
      'valor_solicitado', v_psp.valor_solicitado,
      'moeda', 'BRL',
      'data_pagamento', v_data,
      'meio', 'pix',
      'asaas_transfer_id', v_t.asaas_id
    )),
    jsonb_build_object(
      'supply_pedido_compra_id', v_psp.supply_pedido_compra_id,
      'finance_titulo_id', v_psp.conta_pagar_id
    ),
    v_chave
  );

  UPDATE public.asaas_transfers SET pagamento_efetuado_evento_id = v_evento WHERE id = v_t.id;

  RETURN jsonb_build_object('emitido', true, 'evento_id', v_evento);
END;
$function$

