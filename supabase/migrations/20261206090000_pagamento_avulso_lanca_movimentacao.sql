-- ============================================================================
-- Etapa 121: registrar pagamento e recebimento deixa de gravar valor_pago
-- direto no título. A tela é o terceiro gravador do mesmo número: somava o
-- valor digitado ao acumulado e escrevia status à mão, sem lançar nada no
-- caixa — e o gatilho do banco (fn_sync_valor_pago_movimentacao) recalcula
-- valor_pago a partir das movimentações, apagando o que a tela gravou na
-- primeira movimentação vinculada ao título. Aqui o dinheiro entra pelo
-- caixa como movimentação vinculada e o gatilho deriva valor, data e status,
-- a mesma fonte única da conciliação manual (etapa 120).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.registrar_pagamento_titulo(
  p_conta_pagar_id uuid,
  p_valor numeric,
  p_data date DEFAULT NULL,
  p_conta_bancaria_id uuid DEFAULT NULL,
  p_observacoes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa uuid;
  v_data date := coalesce(p_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'valor_invalido' USING ERRCODE = '22023';
  END IF;

  SELECT cp.empresa_id INTO v_empresa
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
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_recebimento_titulo(
  p_conta_receber_id uuid,
  p_valor numeric,
  p_data date DEFAULT NULL,
  p_conta_bancaria_id uuid DEFAULT NULL,
  p_observacoes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_empresa uuid;
  v_data date := coalesce(p_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'valor_invalido' USING ERRCODE = '22023';
  END IF;

  SELECT cr.empresa_id INTO v_empresa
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

  INSERT INTO public.movimentacoes (
    empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
    descricao, conta_receber_id, origem, observacoes, created_by
  ) VALUES (
    v_empresa, p_conta_bancaria_id, 'entrada', p_valor, v_data,
    'Recebimento de conta a receber', p_conta_receber_id, 'manual',
    nullif(btrim(coalesce(p_observacoes, '')), ''), v_uid
  );

  -- o gatilho só carimba data_recebimento quando o título fecha; no recebimento
  -- parcial a data do primeiro abatimento fica registrada aqui.
  UPDATE public.contas_receber
     SET data_recebimento = coalesce(data_recebimento, v_data),
         conta_bancaria_id = coalesce(conta_bancaria_id, p_conta_bancaria_id)
   WHERE id = p_conta_receber_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.registrar_pagamento_titulo(uuid, numeric, date, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_recebimento_titulo(uuid, numeric, date, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_titulo(uuid, numeric, date, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.registrar_recebimento_titulo(uuid, numeric, date, uuid, text) TO authenticated, service_role;