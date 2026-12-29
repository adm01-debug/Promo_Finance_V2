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
$function$
