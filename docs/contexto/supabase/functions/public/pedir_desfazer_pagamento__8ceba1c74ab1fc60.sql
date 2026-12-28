CREATE OR REPLACE FUNCTION public.pedir_desfazer_pagamento(p_movimentacao_id uuid, p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  m public.movimentacoes%ROWTYPE;
  v_impede jsonb;
  v_id uuid;
BEGIN
  SELECT * INTO m FROM public.movimentacoes x WHERE x.id = p_movimentacao_id FOR UPDATE;
  IF v_uid IS NULL OR m.id IS NULL OR NOT public.empresa_acessivel(m.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Pagamento não encontrado' USING ERRCODE = '42501';
  END IF;
  v_impede := private.impedimento_desfazer(m.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede ->> 'motivo' USING ERRCODE = '22023', DETAIL = v_impede ->> 'codigo';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Escreva o motivo' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.pagamentos_desfeitos (movimentacao_id, conta_pagar_id, empresa_id, valor, motivo, pedido_por)
  VALUES (m.id, m.conta_pagar_id, m.empresa_id, m.valor, btrim(p_motivo), v_uid)
  ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe um pedido para desfazer este pagamento' USING ERRCODE = '23505';
  END IF;
  RETURN v_id;
END
$function$
