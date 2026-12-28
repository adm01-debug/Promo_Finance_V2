CREATE OR REPLACE FUNCTION private.avisa_alcada(p_quem uuid[], p_titulo text, p_mensagem text, p_conta_pagar_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
  SELECT q.id, (SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id), 'alcada', p_titulo, p_mensagem, 'alta',
         p_conta_pagar_id, CASE WHEN p_conta_pagar_id IS NOT NULL THEN 'conta_pagar' END,
         '/aprovacoes'
    FROM (SELECT DISTINCT x AS id FROM unnest(p_quem) x WHERE x IS NOT NULL) q
$function$
