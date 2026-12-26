CREATE OR REPLACE FUNCTION private.liberar_parcelas(p_evento_id uuid, p_oc uuid, p_gatilho text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  r record;
  n integer := 0;
BEGIN
  FOR r IN
    UPDATE public.pagamento_solicitado_parcelas p
       SET liberacao_status = 'liberada', liberada_em = now(), liberada_por_evento_id = p_evento_id
     WHERE p.supply_pedido_compra_id = p_oc
       AND p.gatilho = p_gatilho
       AND p.liberacao_status = 'aguardando_gatilho'
    RETURNING p.*
  LOOP
    n := n + 1;
    UPDATE public.contas_pagar c
       SET tags = array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || r.gatilho),
           metadata = COALESCE(c.metadata, '{}'::jsonb)
                      || jsonb_build_object('liberacao', 'liberada', 'liberada_em', now(),
                                            'liberada_por_evento_id', p_evento_id)
     WHERE c.id = r.conta_pagar_id;
    PERFORM private.finance_fato_publicar(
      'conta_pagar.liberada', 'finance',
      jsonb_build_object('conta_pagar_id', r.conta_pagar_id, 'parcela', r.parcela,
                         'gatilho', r.gatilho, 'empresa_id', r.empresa_id,
                         'fornecedor_id', r.fornecedor_id),
      jsonb_build_object('supply_pedido_compra_id', r.supply_pedido_compra_id::text),
      'conta_pagar.liberada:' || r.parcela_chave
    );
  END LOOP;
  RETURN n;
END
$function$
