CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'liberada', CASE WHEN v_conta.fornecedor_id IS NOT NULL
                     THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia),
    'limite_analista', private.alcada_limite_analista());
END
$function$
