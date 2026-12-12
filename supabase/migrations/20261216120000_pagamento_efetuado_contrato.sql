-- Alinha o payload de `pagamento.efetuado` ao contrato registrado.
--
-- Por que: o recebedor do kit confere o evento contra
-- `contratos/eventos/pagamento.efetuado/v1.json` (promo-tarefas) quando
-- PROMO_EVENTOS_CONTRATO = avisar|exigir. O payload que esta funcao monta hoje
-- reprova em 6 pontos (validador do kit, medido):
--   ids.supply_pagamento_id        -> campo nao previsto no contrato
--   ids.finance_conta_pagar_id     -> campo nao previsto no contrato
--   ids.finance_transferencia_id   -> campo nao previsto no contrato
--   dados.parcela_numero           -> obrigatorio e ausente
--   dados.pagamento_id             -> obrigatorio e ausente
--   dados.comprovante              -> esperava string, veio object
-- Em `exigir` o destino responde 422 contrato_invalido e o pagamento nunca
-- chega ao Supply. Em `avisar` passa, mas so no log.
--
-- O que muda: SO a montagem do payload. `ids` passa a ser o conjunto fechado do
-- contrato (supply_pedido_compra_id, finance_titulo_id). `dados.comprovante`
-- passa a ser o link assinado (string, como o contrato pede) e o arquivo
-- inteiro — bucket, caminho, mime, tamanho, sha256, validade — segue em
-- `dados.comprovante_arquivo`, porque `dados` aceita campo extra e um link que
-- expira nao substitui o arquivo. Os dois ids sem campo no contrato
-- (supply_pagamento_id, finance_transferencia_id) viajam em `dados`. Nenhuma
-- informacao foi perdida. Autorizacao, validacao do comprovante, trava de
-- duplicidade e idempotencia ficam como estao.
--
-- `p_data_pagamento date default null` e obrigatorio: CREATE OR REPLACE nao
-- remove default de funcao existente, e a definicao vigente
-- (20261215110000_pagamento_efetuado_evento.sql:50) declara DEFAULT NULL.
-- Sem ele o replay falha com "cannot remove parameter defaults from existing
-- function" e a migration nunca aplica num banco vazio.

create or replace function public.registrar_comprovante_pagamento_pix(
  p_transferencia_id uuid,
  p_caminho text,
  p_mime text,
  p_tamanho_bytes integer,
  p_sha256 text,
  p_url_assinada text,
  p_url_expira_em timestamp with time zone,
  p_data_pagamento date default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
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
      -- Exigidos pelo contrato v1.
      'parcela_numero', v_psp.parcela,
      'pagamento_id', v_t.id::text,
      -- valor_solicitado é NOT NULL: `valor` nunca sai do payload por ser nulo.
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
$fn$;

revoke all on function public.registrar_comprovante_pagamento_pix(
  uuid, text, text, integer, text, text, timestamp with time zone, date
) from public;
revoke all on function public.registrar_comprovante_pagamento_pix(
  uuid, text, text, integer, text, text, timestamp with time zone, date
) from anon, authenticated;
grant execute on function public.registrar_comprovante_pagamento_pix(
  uuid, text, text, integer, text, text, timestamp with time zone, date
) to service_role;

-- Prova: falha o apply se o payload voltar ao formato que reprova no contrato.
do $prova$
declare
  v_def text := pg_get_functiondef('public.registrar_comprovante_pagamento_pix(uuid, text, text, integer, text, text, timestamp with time zone, date)'::regprocedure);
  v_faltando text[] := '{}';
begin
  if v_def not like '%''finance_titulo_id''%' then v_faltando := v_faltando || 'ids.finance_titulo_id'; end if;
  if v_def not like '%''parcela_numero''%'   then v_faltando := v_faltando || 'dados.parcela_numero'; end if;
  if v_def not like '%''pagamento_id''%'     then v_faltando := v_faltando || 'dados.pagamento_id'; end if;
  if v_def not like '%''comprovante_arquivo''%' then v_faltando := v_faltando || 'dados.comprovante_arquivo'; end if;
  if v_def like '%''finance_conta_pagar_id''%' then v_faltando := v_faltando || 'ids ainda tem finance_conta_pagar_id'; end if;
  if array_length(v_faltando, 1) is not null then
    raise exception 'payload de pagamento.efetuado fora do contrato: %', array_to_string(v_faltando, ', ');
  end if;
  raise notice 'pagamento.efetuado: payload alinhado ao contrato v1 (ids fechado, comprovante string + arquivo)';
end
$prova$;
