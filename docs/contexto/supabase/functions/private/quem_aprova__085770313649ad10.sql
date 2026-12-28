CREATE OR REPLACE FUNCTION private.quem_aprova(p_conta_pagar_id uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH livres AS (
    SELECT DISTINCT p.user_id, p.papel FROM public.papeis_alcada_pagamento p
     WHERE p.ativo AND private.livre_para_assinar(p.user_id, p_conta_pagar_id)
  ), conta AS (
    SELECT private.valor_para_alcada(c.id, c.valor) <= private.alcada_limite_analista() AS do_analista
      FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id
  ), vez AS (
    SELECT 1 AS ordem, l.user_id FROM livres l, conta WHERE conta.do_analista AND l.papel = 'analista_financeiro'
    UNION ALL SELECT 2, l.user_id FROM livres l WHERE l.papel = 'diretora_financeira'
    UNION ALL SELECT 3, l.user_id FROM livres l WHERE l.papel = 'socio'
    UNION ALL SELECT 3, s.id FROM private.substitutos_da_conta(p_conta_pagar_id) s(id)
  )
  SELECT DISTINCT v.user_id FROM vez v WHERE v.ordem = (SELECT min(x.ordem) FROM vez x)
$function$
