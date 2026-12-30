-- O nome de quem pediu, para quem pode assinar aquele pedido.
--
-- O substituto vê só os pedidos em que está substituindo: com a Diretora ou um sócio em serviço, não vê.

CREATE OR REPLACE FUNCTION public.quem_pediu_aprovacao(p_solicitacoes uuid[])
RETURNS TABLE (solicitacao_id uuid, nome text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT s.id, p.full_name
    FROM public.solicitacoes_aprovacao s
    JOIN public.contas_pagar c ON c.id = s.conta_pagar_id
    JOIN public.profiles p ON p.id = COALESCE(s.solicitado_por, s.user_id)
   WHERE s.id = ANY (p_solicitacoes)
     AND public.empresa_acessivel(c.empresa_id)
     AND NULLIF(btrim(p.full_name), '') IS NOT NULL
     AND public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
     AND (private.aprovador_na_alcada((SELECT auth.uid()), private.valor_para_alcada(c.id, c.valor))
          OR private.substituto_vale((SELECT auth.uid()), c.id))
$function$;
REVOKE ALL ON FUNCTION public.quem_pediu_aprovacao(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quem_pediu_aprovacao(uuid[]) TO authenticated;
