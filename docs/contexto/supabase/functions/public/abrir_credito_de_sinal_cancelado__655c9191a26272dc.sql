CREATE OR REPLACE FUNCTION public.abrir_credito_de_sinal_cancelado(p_conta_receber_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_titulo public.contas_receber%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(v_uid, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_titulo FROM public.contas_receber
   WHERE id = p_conta_receber_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_titulo.empresa_id) THEN
    RAISE EXCEPTION 'titulo_nao_encontrado' USING ERRCODE = 'P0002';
  END IF;
  IF v_titulo.status IS DISTINCT FROM 'cancelado' THEN
    RAISE EXCEPTION 'titulo_nao_cancelado' USING ERRCODE = '23514',
      DETAIL = 'O crédito só nasce de título cancelado.';
  END IF;
  RETURN private.abrir_credito_de_sinal_cancelado_interno(p_conta_receber_id, p_motivo, v_uid);
END
$function$
