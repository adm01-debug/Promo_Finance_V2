CREATE OR REPLACE FUNCTION public.alterar_modo_fiscal_pedido(p_analise_id uuid, p_modo_fiscal text, p_motivo text, p_usuario_id uuid)
 RETURNS analises_credito
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_antes public.analises_credito%ROWTYPE;
  v_depois public.analises_credito%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(p_usuario_id, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_antes FROM public.analises_credito WHERE id = p_analise_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'analise_nao_encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_antes.status <> 'aprovado' THEN
    RAISE EXCEPTION 'analise_nao_aprovada' USING ERRCODE = '23514';
  END IF;
  IF p_modo_fiscal IS NULL OR p_modo_fiscal IS NOT DISTINCT FROM v_antes.modo_fiscal THEN
    RAISE EXCEPTION 'modo_fiscal_sem_mudanca' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('app.modo_fiscal_rpc', 'on', true);
  UPDATE public.analises_credito
     SET modo_fiscal = p_modo_fiscal,
         modo_fiscal_versao = modo_fiscal_versao + 1,
         modo_fiscal_callback_status = 'pendente',
         modo_fiscal_callback_erro = NULL
   WHERE id = p_analise_id
  RETURNING * INTO v_depois;
  PERFORM set_config('app.modo_fiscal_rpc', 'off', true);

  INSERT INTO public.analises_credito_historico
    (analise_id, acao, modo_fiscal_anterior, modo_fiscal, motivo, usuario_id)
  VALUES (p_analise_id, 'modo_fiscal_alterado', v_antes.modo_fiscal, p_modo_fiscal,
          left(btrim(p_motivo), 2000), p_usuario_id);

  RETURN v_depois;
END
$function$
