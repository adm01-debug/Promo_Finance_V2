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
$function$
