CREATE OR REPLACE FUNCTION private.contas_pagar_protege_devolucao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.devolucoes_sinal d
                  WHERE d.conta_pagar_id = OLD.id AND d.status <> 'anulada') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'devolucao_nao_se_exclui' USING ERRCODE = '42501';
  END IF;

  IF current_setting('app.devolucao_rpc', true) IS DISTINCT FROM 'on'
     AND (NEW.valor IS DISTINCT FROM OLD.valor
          OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id
          OR COALESCE(NEW.desconto, 0) > 0
          OR COALESCE(NEW.valor_ajuste_conciliacao, 0) <> 0
          OR (NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL)
          OR (NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM 'cancelado')) THEN
    RAISE EXCEPTION 'devolucao_integral_nao_muda' USING ERRCODE = '42501',
      DETAIL = 'O sinal é devolvido por inteiro. Registro feito por engano se anula em Devoluções de sinal, com motivo.';
  END IF;

  IF NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago'
     AND COALESCE(NEW.valor_pago, 0) < NEW.valor THEN
    RAISE EXCEPTION 'devolucao_incompleta' USING ERRCODE = '23514',
      DETAIL = 'O valor pago é menor que o sinal recebido.';
  END IF;

  -- Mesma alçada do pagamento a fornecedor, que não alcança conta sem fornecedor.
  IF auth.uid() IS NOT NULL
     AND ((NEW.status IN ('pago', 'parcial') AND OLD.status IS DISTINCT FROM NEW.status AND OLD.status IS DISTINCT FROM 'pago')
          OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0))
     AND NOT private.pagamento_fornecedor_aprovado(NEW.id, NEW.valor) THEN
    RAISE EXCEPTION 'Devolução de sinal exige aprovação na alçada' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
