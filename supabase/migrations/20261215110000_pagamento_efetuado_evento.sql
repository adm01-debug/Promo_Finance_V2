-- RB-012: evento `pagamento.efetuado` do Finance para o Supply, com o comprovante.
--
-- Regra B2 (REGRAS-PAGAMENTO-FORNECEDOR): o Finance paga, anexa o comprovante e
-- avisa o Supply que pagou; o Supply é quem envia o comprovante ao fornecedor.
--
-- O QUE FAZ
--   * Guarda, na transferência PIX do Asaas, o comprovante OFICIAL baixado do
--     Asaas (caminho no bucket privado, SHA-256, tipo, tamanho).
--   * `registrar_comprovante_pagamento_pix` (só service_role, chamada pelas edges
--     asaas-webhook e asaas-proxy) confere que o banco confirmou (status DONE),
--     grava o comprovante e publica UM `pagamento.efetuado` na outbox do kit de
--     eventos (RB-004). Sem a transferência confirmada ou sem o arquivo, não
--     publica nada: o evento nunca anuncia pagamento não confirmado.
--   * Uma vez por parcela: `chave_unica = 'pagamento.efetuado:' || parcela_chave`.
--     Reprocessar o webhook ou sincronizar de novo devolve o mesmo evento.
--   * Contrato completo em docs/contratos/pagamento-efetuado.md.
--
-- NÃO FAZ (fica registrado no PR): fechar a conta a pagar (baixa) quando o Asaas
-- confirma, caminho de pagamento manual (RB-011) e o destino do Supply em
-- `evento_destinos` (configuração, com segredo PROMO_EVENTOS_*).

-- 1. Bucket privado (já existe em produção, com as policies de 20261130030500) -------
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprovantes-financeiro', 'comprovantes-financeiro', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Comprovante guardado na transferência ---------------------------------------------
ALTER TABLE public.asaas_transfers
  ADD COLUMN IF NOT EXISTS comprovante_storage_path text,
  ADD COLUMN IF NOT EXISTS comprovante_sha256 text,
  ADD COLUMN IF NOT EXISTS comprovante_mime text,
  ADD COLUMN IF NOT EXISTS comprovante_tamanho_bytes integer,
  ADD COLUMN IF NOT EXISTS comprovante_guardado_em timestamptz,
  ADD COLUMN IF NOT EXISTS pagamento_efetuado_evento_id uuid;

COMMENT ON COLUMN public.asaas_transfers.comprovante_storage_path IS
  'RB-012: caminho do comprovante oficial do Asaas no bucket privado comprovantes-financeiro.';
COMMENT ON COLUMN public.asaas_transfers.pagamento_efetuado_evento_id IS
  'RB-012: evento_id do pagamento.efetuado publicado para esta transferência (null = ainda não publicado).';

-- 3. Confirmar o comprovante e publicar o evento ------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_comprovante_pagamento_pix(
  p_transferencia_id uuid,
  p_caminho text,
  p_mime text,
  p_tamanho_bytes integer,
  p_sha256 text,
  p_url_assinada text,
  p_url_expira_em timestamptz,
  p_data_pagamento date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_t        record;
  v_psp      record;
  v_chave    text;
  v_evento   uuid;
  v_existente uuid;
  v_data     date;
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

  v_chave := 'pagamento.efetuado:' || v_psp.parcela_chave;
  SELECT o.evento_id INTO v_existente FROM public.outbox o WHERE o.chave_unica = v_chave;
  IF v_existente IS NOT NULL THEN
    -- A parcela já foi anunciada por outra transferência: não anuncia de novo
    -- (pagamento em dobro precisa de olho humano, não de segundo evento).
    RETURN jsonb_build_object('emitido', false, 'motivo', 'parcela_ja_anunciada', 'evento_id', v_existente);
  END IF;

  v_data := COALESCE(p_data_pagamento, (now() AT TIME ZONE 'America/Sao_Paulo')::date);

  v_evento := public.eventos_publicar(
    'pagamento.efetuado', 'finance',
    jsonb_strip_nulls(jsonb_build_object(
      'idempotency_key', v_chave,
      'compra_numero', v_psp.compra_numero,
      'parcela', v_psp.parcela,
      'total_parcelas', v_psp.total_parcelas,
      'valor', v_t.valor,
      'valor_solicitado', v_psp.valor_solicitado,
      'moeda', 'BRL',
      'data_pagamento', v_data,
      'meio', 'pix',
      'asaas_transfer_id', v_t.asaas_id,
      'comprovante', jsonb_build_object(
        'bucket', 'comprovantes-financeiro',
        'caminho', v_t.comprovante_storage_path,
        'mime_type', v_t.comprovante_mime,
        'tamanho_bytes', v_t.comprovante_tamanho_bytes,
        'sha256', v_t.comprovante_sha256,
        'url_assinada', p_url_assinada,
        'url_expira_em', p_url_expira_em
      )
    )),
    jsonb_strip_nulls(jsonb_build_object(
      'supply_pedido_compra_id', v_psp.supply_pedido_compra_id,
      'supply_pagamento_id', v_psp.supply_pagamento_id,
      'finance_conta_pagar_id', v_psp.conta_pagar_id,
      'finance_transferencia_id', v_t.id
    )),
    v_chave
  );

  UPDATE public.asaas_transfers SET pagamento_efetuado_evento_id = v_evento WHERE id = v_t.id;

  RETURN jsonb_build_object('emitido', true, 'evento_id', v_evento);
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_comprovante_pagamento_pix(uuid, text, text, integer, text, text, timestamptz, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_comprovante_pagamento_pix(uuid, text, text, integer, text, text, timestamptz, date)
  TO service_role;
