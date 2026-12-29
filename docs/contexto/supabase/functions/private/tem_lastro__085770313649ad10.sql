CREATE OR REPLACE FUNCTION private.tem_lastro(p_conta_pagar_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p WHERE p.conta_pagar_id = p_conta_pagar_id)
      OR EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id)
      OR EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND c.fornecedor_id IS NULL
                    AND private.situacao_do_cadastro(c.id, NULL, c.categoria_id) = 'isento')
$function$
