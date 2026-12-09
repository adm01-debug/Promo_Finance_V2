CREATE OR REPLACE FUNCTION public.registrar_recebimento_titulo(p_conta_receber_id uuid, p_valor numeric, p_data date DEFAULT NULL::date, p_conta_bancaria_id uuid DEFAULT NULL::uuid, p_observacoes text DEFAULT NULL::text)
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
$function$
