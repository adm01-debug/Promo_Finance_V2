CREATE OR REPLACE FUNCTION private.avisa_financeiro(p_empresa uuid, p_id uuid, p_tipo text, p_titulo text, p_mensagem text, p_entidade text DEFAULT 'compra'::text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
  SELECT u.user_id, p_empresa, p_tipo, p_titulo, p_mensagem, 'alta', p_id, p_entidade,
         CASE p_entidade WHEN 'conta_pagar' THEN '/contas-pagar' WHEN 'conta_receber' THEN '/contas-receber' ELSE '/aprovacoes' END
    FROM public.user_empresas u
   WHERE u.empresa_id = p_empresa AND u.ativo
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.user_id AND r.role IN ('admin', 'financeiro') AND r.is_active)
$function$
