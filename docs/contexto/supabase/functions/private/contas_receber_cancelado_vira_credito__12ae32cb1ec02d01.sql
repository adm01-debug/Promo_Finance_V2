CREATE OR REPLACE FUNCTION private.contas_receber_cancelado_vira_credito()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_motivo text;
BEGIN
  IF NEW.status <> 'cancelado' OR OLD.status = 'cancelado' THEN
    RETURN NEW;
  END IF;

  -- Já tem crédito: nada a fazer (o gatilho roda uma vez por cancelamento).
  IF EXISTS (SELECT 1 FROM public.creditos_sinal c WHERE c.conta_receber_id = NEW.id) THEN
    RETURN NEW;
  END IF;

  -- Antes da compra o sinal é devolvido, não vira crédito: fica com a devolução.
  IF NOT private.compra_ja_ocorreu(NEW.pedido_numero) THEN
    RETURN NEW;
  END IF;

  -- Motivo do cancelamento é obrigatório (trava C2). Sem motivo, não cancela.
  v_motivo := COALESCE(
    NULLIF(btrim(COALESCE(NEW.metadata->>'motivo_cancelamento', '')), ''),
    NULLIF(btrim(COALESCE(pg_catalog.current_setting('app.motivo_cancelamento', true), '')), ''));
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514',
      DETAIL = 'Cancelar pedido já comprado exige motivo: com ele o sinal vira crédito do cliente.';
  END IF;

  -- auth.uid() é nulo quando quem cancela é o servidor: o crédito fica sem autor,
  -- e a trilha é a do cancelamento.
  PERFORM private.abrir_credito_de_sinal_cancelado_interno(NEW.id, v_motivo, auth.uid());
  RETURN NEW;
END
$function$
