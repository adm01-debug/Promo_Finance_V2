CREATE OR REPLACE FUNCTION private.extrato_ja_lancou(p_conta_pagar uuid, p_conta_receber uuid, p_valor numeric, p_ref text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.movimentacoes m SET ref_origem = p_ref
   WHERE m.id = (SELECT x.id FROM public.movimentacoes x
                  WHERE (x.conta_pagar_id = p_conta_pagar OR x.conta_receber_id = p_conta_receber) AND x.origem = 'conciliacao'
                    AND x.tipo = CASE WHEN p_conta_pagar IS NOT NULL THEN 'saida' ELSE 'entrada' END
                    AND x.ref_origem IS NULL AND x.deleted_at IS NULL AND abs(x.valor - p_valor) <= 0.01 AND private.e_conta_asaas(x.conta_bancaria_id)
                  ORDER BY x.created_at LIMIT 1 FOR UPDATE);
  RETURN FOUND;
END
$function$
