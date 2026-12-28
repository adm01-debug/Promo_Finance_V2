CREATE OR REPLACE FUNCTION private.dispensa_aprovacao(p_conta_pagar_id uuid, p_fornecedor_id uuid, p_categoria_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_fornecedor_id IS NULL
     AND private.categoria_sem_aprovacao(p_categoria_id)
     AND NOT EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id)
     AND NOT EXISTS (SELECT 1 FROM private.contas_dispensadas_depois x WHERE x.conta_pagar_id = p_conta_pagar_id)
     -- Nome ou documento de fornecedor cadastrado: é pagamento a fornecedor, não tarifa.
     AND NOT EXISTS (SELECT 1 FROM public.contas_pagar c,
                            unnest(private.chaves_do_recebedor(NULL, c.fornecedor_nome, c.fornecedor_documento, NULL)) k
                      WHERE c.id = p_conta_pagar_id AND k LIKE 'forn:%')
$function$
