CREATE OR REPLACE FUNCTION public.liberados_pela_dupla()
 RETURNS TABLE(conta_pagar_id uuid, descricao text, fornecedor_nome text, valor numeric, assinaram text, libera_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT c.id, c.descricao::text, c.fornecedor_nome::text, c.valor, a.nomes, private.dupla_libera_em(s.id, private.valor_para_alcada(c.id, c.valor))
    FROM public.contas_pagar c
    JOIN LATERAL (SELECT x.id, x.status FROM public.solicitacoes_aprovacao x WHERE x.conta_pagar_id = c.id
                   ORDER BY x.solicitado_em DESC, x.created_at DESC, x.id DESC LIMIT 1) s ON s.status = 'aprovado'
    JOIN LATERAL (SELECT string_agg(COALESCE(p.full_name, p.email), ' e ' ORDER BY y.assinado_em) AS nomes
                    FROM public.aprovacao_assinaturas y LEFT JOIN public.profiles p ON p.id = y.user_id
                   WHERE y.solicitacao_id = s.id AND y.como = 'substituto' HAVING count(*) >= 2) a ON true
   WHERE c.deleted_at IS NULL AND c.status NOT IN ('pago', 'parcial', 'cancelado') AND public.empresa_acessivel(c.empresa_id)
     AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento eu
                  WHERE eu.user_id = auth.uid() AND eu.ativo AND eu.papel IN ('diretora_financeira', 'socio'))
   ORDER BY c.data_vencimento
$function$
