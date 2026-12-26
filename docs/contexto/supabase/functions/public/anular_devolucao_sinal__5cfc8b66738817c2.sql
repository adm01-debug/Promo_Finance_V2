CREATE OR REPLACE FUNCTION public.anular_devolucao_sinal(p_devolucao_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_dev public.devolucoes_sinal%ROWTYPE;
  v_conta public.contas_pagar%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO v_dev FROM public.devolucoes_sinal WHERE id = p_devolucao_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_dev.empresa_id) THEN
    RAISE EXCEPTION 'devolucao_nao_encontrada' USING ERRCODE = 'P0002';
  END IF;
  -- Conta antes da devolução: mesma ordem de trava do pagamento.
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = v_dev.conta_pagar_id FOR UPDATE;
  SELECT * INTO v_dev FROM public.devolucoes_sinal WHERE id = p_devolucao_id FOR UPDATE;
  IF v_dev.status <> 'pendente' OR COALESCE(v_conta.valor_pago, 0) > 0 THEN
    RAISE EXCEPTION 'devolucao_ja_paga_ou_anulada' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('app.devolucao_rpc', 'on', true);
  UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = v_dev.conta_pagar_id;
  PERFORM set_config('app.devolucao_rpc', 'off', true);

  UPDATE public.devolucoes_sinal SET status = 'anulada' WHERE id = v_dev.id;
  INSERT INTO public.devolucoes_sinal_historico (devolucao_id, acao, detalhe, usuario_id)
  VALUES (v_dev.id, 'anulada', left(btrim(p_motivo), 2000), v_uid);
END
$function$
