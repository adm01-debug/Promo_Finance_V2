CREATE OR REPLACE FUNCTION private.pagamento_na_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT s.id, s.status, s.user_id, s.solicitado_por
          FROM public.solicitacoes_aprovacao s
         WHERE s.conta_pagar_id = p_conta_pagar_id
         ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
         LIMIT 1
      ) ult
      JOIN public.aprovacao_assinaturas a ON a.solicitacao_id = ult.id
      JOIN public.contas_pagar c ON c.id = p_conta_pagar_id
     WHERE ult.status = 'aprovado'
       AND a.user_id IS DISTINCT FROM ult.user_id
       AND a.user_id IS DISTINCT FROM ult.solicitado_por
       AND a.user_id IS DISTINCT FROM c.user_id
       AND p_valor <= COALESCE(a.valor_assinado, 0) + 0.01   -- tolerância da conciliação
       AND a.fornecedor_assinado IS NOT DISTINCT FROM c.fornecedor_id
       AND private.aprovador_na_alcada(
             a.user_id, private.valor_para_alcada(p_conta_pagar_id, p_valor, p_dia))
  )
$function$
