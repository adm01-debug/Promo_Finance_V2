-- Baixa de títulos e acordo de parcelamento seguem a mesma regra de papel de contas a pagar e a receber.
--
-- As três funções passam a conferir o papel além do vínculo com a empresa. O resto do corpo não muda.
-- Assinatura e permissões continuam as mesmas (CREATE OR REPLACE conserva o GRANT).

CREATE OR REPLACE FUNCTION public.criar_acordo_parcelamento(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid            uuid := auth.uid();
  v_empresa_id     uuid := (p_payload->>'empresa_id')::uuid;
  v_numero         text;
  v_acordo_id      uuid;
  v_parcelas       jsonb := COALESCE(p_payload->'parcelas', '[]'::jsonb);
  v_contas_ids     uuid[];
  v_qtd_contas     integer := 0;
  v_contas_empresa integer := 0;
  v_atualizadas    integer := 0;
  v_parcelas_ins   integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Só o financeiro ou o administrador cria acordo' USING ERRCODE = '42501';
  END IF;

  IF v_empresa_id IS NULL OR NOT public.empresa_acessivel(v_empresa_id) THEN
    RAISE EXCEPTION 'empresa_inacessivel' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(v_parcelas) <> 'array' OR jsonb_array_length(v_parcelas) = 0 THEN
    RAISE EXCEPTION 'acordo_sem_parcelas' USING ERRCODE = '22023';
  END IF;

  IF (p_payload->>'numero_parcelas')::integer <> jsonb_array_length(v_parcelas) THEN
    RAISE EXCEPTION 'numero_parcelas_divergente_das_parcelas' USING ERRCODE = '22023';
  END IF;

  v_contas_ids := COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'contas_receber_ids', '[]'::jsonb)))::uuid[],
    '{}'::uuid[]
  );
  v_qtd_contas := COALESCE(array_length(v_contas_ids, 1), 0);

  IF v_qtd_contas > 0 THEN
    SELECT count(*)::integer
      INTO v_contas_empresa
      FROM public.contas_receber cr
     WHERE cr.id = ANY (v_contas_ids)
       AND cr.empresa_id = v_empresa_id;

    IF v_contas_empresa <> v_qtd_contas THEN
      RAISE EXCEPTION 'conta_receber_fora_da_empresa_do_acordo' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_numero := public.gerar_numero_acordo();

  INSERT INTO public.acordos_parcelamento (
    numero_acordo, cliente_id, cliente_nome, cliente_email, cliente_telefone,
    valor_original, valor_total_acordo, desconto_aplicado, juros_aplicado,
    numero_parcelas, valor_parcela, data_primeiro_vencimento, dia_vencimento,
    observacoes, contas_receber_ids, empresa_id, created_by
  ) VALUES (
    v_numero,
    NULLIF(p_payload->>'cliente_id', '')::uuid,
    p_payload->>'cliente_nome',
    NULLIF(p_payload->>'cliente_email', ''),
    NULLIF(p_payload->>'cliente_telefone', ''),
    (p_payload->>'valor_original')::numeric,
    (p_payload->>'valor_total_acordo')::numeric,
    COALESCE((p_payload->>'desconto_aplicado')::numeric, 0),
    COALESCE((p_payload->>'juros_aplicado')::numeric, 0),
    (p_payload->>'numero_parcelas')::integer,
    (p_payload->>'valor_parcela')::numeric,
    (p_payload->>'data_primeiro_vencimento')::date,
    (p_payload->>'dia_vencimento')::integer,
    NULLIF(p_payload->>'observacoes', ''),
    v_contas_ids,
    v_empresa_id,
    v_uid
  )
  RETURNING id INTO v_acordo_id;

  INSERT INTO public.parcelas_acordo (acordo_id, numero_parcela, valor, data_vencimento, status)
  SELECT v_acordo_id,
         (p->>'numero_parcela')::integer,
         (p->>'valor')::numeric,
         (p->>'data_vencimento')::date,
         'pendente'
    FROM jsonb_array_elements(v_parcelas) AS p;

  GET DIAGNOSTICS v_parcelas_ins = ROW_COUNT;
  IF v_parcelas_ins <> jsonb_array_length(v_parcelas) THEN
    RAISE EXCEPTION 'parcelas_nao_gravadas' USING ERRCODE = 'P0001';
  END IF;

  IF v_qtd_contas > 0 THEN
    UPDATE public.contas_receber
       SET status = 'em_acordo',
           observacoes = 'Em acordo: ' || v_numero
     WHERE id = ANY (v_contas_ids);

    GET DIAGNOSTICS v_atualizadas = ROW_COUNT;
    IF v_atualizadas <> v_qtd_contas THEN
      RAISE EXCEPTION 'contas_nao_sairam_da_regua' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'acordo_id', v_acordo_id,
    'numero_acordo', v_numero,
    'parcelas', v_parcelas_ins,
    'contas_em_acordo', v_atualizadas
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.registrar_pagamento_titulo(p_conta_pagar_id uuid, p_valor numeric, p_data date DEFAULT NULL::date, p_conta_bancaria_id uuid DEFAULT NULL::uuid, p_observacoes text DEFAULT NULL::text, p_expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa uuid;
  v_atualizado_em timestamptz;
  v_versao timestamptz;
  v_data date := coalesce(p_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Só o financeiro ou o administrador registra pagamento' USING ERRCODE = '42501';
  END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'valor_invalido' USING ERRCODE = '22023';
  END IF;

  SELECT cp.empresa_id, cp.updated_at INTO v_empresa, v_atualizado_em
    FROM public.contas_pagar cp
   WHERE cp.id = p_conta_pagar_id;

  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'conta_pagar_not_found' USING ERRCODE = 'P0002';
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

  IF p_conta_bancaria_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
      FROM public.contas_bancarias cb
     WHERE cb.id = p_conta_bancaria_id
       AND cb.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_bancaria' USING ERRCODE = '42501';
  END IF;

  -- Concorrência otimista só quando a tela manda a versão vista: o diálogo
  -- (etapa 121) não manda e segue sem lock, como antes.
  IF p_expected_updated_at IS NOT NULL AND v_atualizado_em IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'conflito_versao' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.movimentacoes (
    empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
    descricao, conta_pagar_id, origem, observacoes, created_by
  ) VALUES (
    v_empresa, p_conta_bancaria_id, 'saida', p_valor, v_data,
    'Pagamento de conta a pagar', p_conta_pagar_id, 'manual',
    nullif(btrim(coalesce(p_observacoes, '')), ''), v_uid
  );

  -- o gatilho só carimba data_pagamento quando o título fecha; no pagamento
  -- parcial a data do primeiro abatimento fica registrada aqui.
  UPDATE public.contas_pagar
     SET data_pagamento = coalesce(data_pagamento, v_data),
         conta_bancaria_id = coalesce(conta_bancaria_id, p_conta_bancaria_id)
   WHERE id = p_conta_pagar_id;

  -- A escrita por baixo do gatilho precisa produzir versão nova: é o que
  -- impede dois usuários baixarem o mesmo título em massa ao mesmo tempo.
  UPDATE public.contas_pagar SET updated_at = now() WHERE id = p_conta_pagar_id
  RETURNING updated_at INTO v_versao;
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_recebimento_titulo(p_conta_receber_id uuid, p_valor numeric, p_data date DEFAULT NULL::date, p_conta_bancaria_id uuid DEFAULT NULL::uuid, p_observacoes text DEFAULT NULL::text, p_expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_ref_origem text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa uuid;
  v_atualizado_em timestamptz;
  v_data date := coalesce(p_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Só o financeiro ou o administrador registra recebimento' USING ERRCODE = '42501';
  END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'valor_invalido' USING ERRCODE = '22023';
  END IF;

  -- Reconfirmação do mesmo crédito do extrato: a movimentação já lançada é a
  -- prova de que este título já foi liquidado por ele.
  IF p_ref_origem IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.movimentacoes m
     WHERE m.ref_origem = p_ref_origem
       AND m.conta_receber_id = p_conta_receber_id
       AND m.deleted_at IS NULL
  ) THEN
    RETURN false;
  END IF;

  SELECT cr.empresa_id, cr.updated_at INTO v_empresa, v_atualizado_em
    FROM public.contas_receber cr
   WHERE cr.id = p_conta_receber_id;

  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'conta_receber_not_found' USING ERRCODE = 'P0002';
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

  IF p_conta_bancaria_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
      FROM public.contas_bancarias cb
     WHERE cb.id = p_conta_bancaria_id
       AND cb.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_bancaria' USING ERRCODE = '42501';
  END IF;

  IF p_expected_updated_at IS NOT NULL AND v_atualizado_em IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'conflito_versao' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.movimentacoes (
    empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
    descricao, conta_receber_id, origem, observacoes, ref_origem, created_by
  ) VALUES (
    v_empresa, p_conta_bancaria_id, 'entrada', p_valor, v_data,
    'Recebimento de conta a receber', p_conta_receber_id, 'manual',
    nullif(btrim(coalesce(p_observacoes, '')), ''), nullif(btrim(coalesce(p_ref_origem, '')), ''), v_uid
  );

  UPDATE public.contas_receber
     SET data_recebimento = coalesce(data_recebimento, v_data),
         conta_bancaria_id = coalesce(conta_bancaria_id, p_conta_bancaria_id)
   WHERE id = p_conta_receber_id;

  UPDATE public.contas_receber SET updated_at = now() WHERE id = p_conta_receber_id;

  RETURN true;
END;
$function$;
