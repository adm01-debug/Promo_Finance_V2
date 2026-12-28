CREATE OR REPLACE FUNCTION public.pagamentos_da_conta(p_conta_pagar_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_empresa uuid := (SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id);
BEGIN
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa)
     OR NOT public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'id', m.id, 'valor', m.valor, 'data', m.data_movimentacao::date, 'origem', m.origem,
             'registrado_por', m.created_by, 'desfeito', m.conta_pagar_desfeita_id IS NOT NULL,
             'impedimento', private.impedimento_desfazer(m.id),
             'contrario', (SELECT jsonb_build_object('id', e.id, 'valor', e.valor, 'data', e.data_movimentacao::date, 'registrado_em', e.created_at)
                             FROM public.movimentacoes e WHERE e.estorno_de = m.id),
             'pedido', (SELECT to_jsonb(d) - 'empresa_id' - 'conta_pagar_id' - 'movimentacao_id' FROM public.pagamentos_desfeitos d
                         WHERE d.movimentacao_id = m.id ORDER BY d.pedido_em DESC LIMIT 1)
           ) ORDER BY m.data_movimentacao DESC, m.created_at DESC)
      FROM public.movimentacoes m
     WHERE (m.conta_pagar_id = p_conta_pagar_id OR m.conta_pagar_desfeita_id = p_conta_pagar_id)
       AND m.tipo = 'saida' AND m.deleted_at IS NULL), '[]'::jsonb);
END
$function$
