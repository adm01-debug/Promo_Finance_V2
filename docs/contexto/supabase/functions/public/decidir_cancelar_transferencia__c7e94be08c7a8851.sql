CREATE OR REPLACE FUNCTION public.decidir_cancelar_transferencia(p_pedido_id uuid, p_confirmar boolean, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  p public.transferencias_canceladas%ROWTYPE;
  t public.transferencias%ROWTYPE;
  v_impede text;
  v_status text;
BEGIN
  SELECT * INTO p FROM public.transferencias_canceladas x WHERE x.id = p_pedido_id FOR UPDATE;
  IF v_uid IS NULL OR p.id IS NULL OR NOT public.empresa_acessivel(p.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '42501';
  END IF;
  IF p.status <> 'pendente' THEN
    RAISE EXCEPTION 'Este pedido já foi decidido' USING ERRCODE = '22023', DETAIL = p.status;
  END IF;
  SELECT * INTO t FROM public.transferencias x WHERE x.id = p.transferencia_id FOR UPDATE;

  IF v_uid = p.pedido_por THEN
    IF p_confirmar IS TRUE THEN
      RAISE EXCEPTION 'Quem pediu não confirma' USING ERRCODE = '42501';
    END IF;
    v_status := 'cancelado';
  ELSE
    IF v_uid = t.user_id THEN
      RAISE EXCEPTION 'Quem fez a transferência não confirma' USING ERRCODE = '42501';
    END IF;
    -- A mesma alçada de pagar. Sem saber quem fez a transferência, só acima do analista.
    IF NOT private.aprovador_na_alcada(v_uid, GREATEST(t.valor, CASE WHEN t.user_id IS NULL THEN private.alcada_limite_analista() + 0.01 END)) THEN
      RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
        DETAIL = format('Até R$ %s decide o analista financeiro; acima, a Diretora Financeira ou um sócio.', private.alcada_limite_analista());
    END IF;
    IF p_confirmar IS TRUE THEN
      v_impede := private.impedimento_cancelar_transferencia(t.id);
      IF v_impede IS NOT NULL THEN
        RAISE EXCEPTION '%', v_impede USING ERRCODE = '22023';
      END IF;
      UPDATE public.transferencias SET status = 'cancelado', cancelado_em = now() WHERE id = t.id;
      v_status := 'confirmado';
    ELSE
      IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
        RAISE EXCEPTION 'Escreva o motivo da recusa' USING ERRCODE = '22023';
      END IF;
      v_status := 'recusado';
    END IF;
  END IF;

  UPDATE public.transferencias_canceladas
     SET status = v_status, decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), '')
   WHERE id = p.id;
  RETURN jsonb_build_object('status', v_status);
END
$function$
