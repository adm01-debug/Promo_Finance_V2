CREATE OR REPLACE FUNCTION public.registrar_pagamento_nao_realizado(p_conta_pagar_id uuid, p_motivo text, p_detalhe text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid     uuid := auth.uid();
  v_empresa uuid;
  v_status  text;
  v_id      uuid;
BEGIN
  IF v_uid IS NULL
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para registrar pagamento não realizado' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id, c.status::text INTO v_empresa, v_status
    FROM public.contas_pagar c
   WHERE c.id = p_conta_pagar_id AND c.deleted_at IS NULL;
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Conta a pagar não encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_status = 'cancelado' THEN
    RAISE EXCEPTION 'Conta cancelada não tem pagamento a realizar' USING ERRCODE = '22023';
  END IF;

  IF p_motivo IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.pagamento_nao_realizado_motivos m WHERE m.codigo = p_motivo
  ) THEN
    RAISE EXCEPTION 'Pagamento não realizado exige um dos motivos: %',
      (SELECT string_agg(m.codigo, ', ' ORDER BY m.ordem) FROM public.pagamento_nao_realizado_motivos m)
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.pagamentos_nao_realizados n
     WHERE n.conta_pagar_id = p_conta_pagar_id AND n.resolvido_em IS NULL
  ) THEN
    RAISE EXCEPTION 'Esta conta já tem um pagamento não realizado em aberto' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.pagamentos_nao_realizados
    (conta_pagar_id, empresa_id, motivo, detalhe, registrado_por)
  VALUES
    (p_conta_pagar_id, v_empresa, p_motivo, NULLIF(btrim(COALESCE(p_detalhe, '')), ''), v_uid)
  RETURNING id INTO v_id;
  RETURN v_id;
END
$function$
