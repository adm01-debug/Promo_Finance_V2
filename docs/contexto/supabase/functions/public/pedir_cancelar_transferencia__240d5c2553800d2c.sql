CREATE OR REPLACE FUNCTION public.pedir_cancelar_transferencia(p_transferencia_id uuid, p_motivo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  t public.transferencias%ROWTYPE;
  v_impede text;
  v_id uuid;
BEGIN
  SELECT * INTO t FROM public.transferencias x WHERE x.id = p_transferencia_id FOR UPDATE;
  IF v_uid IS NULL OR t.id IS NULL OR NOT public.empresa_acessivel(t.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Transferência não encontrada' USING ERRCODE = '42501';
  END IF;
  v_impede := private.impedimento_cancelar_transferencia(t.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede USING ERRCODE = '22023';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Escreva o motivo' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.transferencias_canceladas (transferencia_id, empresa_id, valor, motivo, pedido_por)
  VALUES (t.id, t.empresa_id, t.valor, btrim(p_motivo), v_uid)
  ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe um pedido para cancelar esta transferência' USING ERRCODE = '23505';
  END IF;
  RETURN v_id;
END
$function$
