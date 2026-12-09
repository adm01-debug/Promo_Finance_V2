CREATE OR REPLACE FUNCTION public.fn_sync_valor_pago_movimentacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total NUMERIC;
  v_valor_conta NUMERIC;
  v_cp_pairs UUID[][];
  v_cr_pairs UUID[][];
  v_pair UUID[];
  v_id UUID;
  v_emp UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_cp_pairs := ARRAY[[OLD.conta_pagar_id, OLD.empresa_id]];
    v_cr_pairs := ARRAY[[OLD.conta_receber_id, OLD.empresa_id]];
  ELSIF TG_OP = 'UPDATE' THEN
    v_cp_pairs := ARRAY[[OLD.conta_pagar_id, OLD.empresa_id], [NEW.conta_pagar_id, NEW.empresa_id]];
    v_cr_pairs := ARRAY[[OLD.conta_receber_id, OLD.empresa_id], [NEW.conta_receber_id, NEW.empresa_id]];
  ELSE
    v_cp_pairs := ARRAY[[NEW.conta_pagar_id, NEW.empresa_id]];
    v_cr_pairs := ARRAY[[NEW.conta_receber_id, NEW.empresa_id]];
  END IF;

  FOREACH v_pair SLICE 1 IN ARRAY v_cp_pairs LOOP
    v_id := v_pair[1];
    v_emp := v_pair[2];
    CONTINUE WHEN v_id IS NULL;
    IF NOT EXISTS (
      SELECT 1 FROM contas_pagar WHERE id = v_id AND empresa_id = v_emp
    ) THEN
      RAISE EXCEPTION 'movimentacao vinculada a conta_pagar de outra empresa (%)', v_emp;
    END IF;

    -- Só saída paga conta a pagar; entrada vinculada a CP não reduz a dívida.
    SELECT COALESCE(SUM(valor), 0)
      + COALESCE((SELECT valor_ajuste_conciliacao FROM contas_pagar WHERE id = v_id), 0)
      INTO v_total
    FROM movimentacoes
    WHERE conta_pagar_id = v_id AND deleted_at IS NULL AND tipo = 'saida';

    SELECT valor INTO v_valor_conta FROM contas_pagar WHERE id = v_id;

    UPDATE contas_pagar SET
      valor_pago = v_total,
      status = CASE
        WHEN status = 'cancelado' THEN 'cancelado'
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        WHEN status = 'vencido' THEN 'vencido'
        ELSE 'pendente'
      END,
      data_pagamento = CASE
        WHEN v_total >= v_valor_conta THEN
          COALESCE(
            (SELECT max(data_movimentacao) FROM movimentacoes
              WHERE conta_pagar_id = v_id AND deleted_at IS NULL AND tipo = 'saida'),
            (now() AT TIME ZONE 'America/Sao_Paulo')::date
          )
        ELSE data_pagamento
      END
    WHERE id = v_id;
  END LOOP;

  FOREACH v_pair SLICE 1 IN ARRAY v_cr_pairs LOOP
    v_id := v_pair[1];
    v_emp := v_pair[2];
    CONTINUE WHEN v_id IS NULL;
    IF NOT EXISTS (
      SELECT 1 FROM contas_receber WHERE id = v_id AND empresa_id = v_emp
    ) THEN
      RAISE EXCEPTION 'movimentacao vinculada a conta_receber de outra empresa (%)', v_emp;
    END IF;

    SELECT COALESCE(SUM(valor), 0)
      + COALESCE((SELECT valor_ajuste_conciliacao FROM contas_receber WHERE id = v_id), 0)
      INTO v_total
    FROM movimentacoes
    WHERE conta_receber_id = v_id AND deleted_at IS NULL AND tipo = 'entrada';

    SELECT valor INTO v_valor_conta FROM contas_receber WHERE id = v_id;

    UPDATE contas_receber SET
      valor_recebido = v_total,
      status = CASE
        WHEN status = 'cancelado' THEN 'cancelado'
        WHEN status = 'em_acordo' THEN 'em_acordo'
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        WHEN status = 'vencido' THEN 'vencido'
        ELSE 'pendente'
      END,
      data_recebimento = CASE
        WHEN v_total >= v_valor_conta THEN
          COALESCE(
            (SELECT max(data_movimentacao) FROM movimentacoes
              WHERE conta_receber_id = v_id AND deleted_at IS NULL AND tipo = 'entrada'),
            (now() AT TIME ZONE 'America/Sao_Paulo')::date
          )
        ELSE data_recebimento
      END
    WHERE id = v_id;
  END LOOP;

  RETURN COALESCE(NEW, OLD);
END;
$function$
