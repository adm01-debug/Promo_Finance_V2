CREATE OR REPLACE FUNCTION private.movimentacao_de_pagamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP <> 'INSERT' AND OLD.conta_pagar_id IS NOT NULL AND OLD.tipo = 'saida' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Lançamento de pagamento não se altera'
        USING ERRCODE = '42501', HINT = 'Se o pagamento veio do extrato, desfaça a conciliação na tela Conciliação.';
    END IF;
    IF NEW.valor IS DISTINCT FROM OLD.valor
       OR NEW.data_movimentacao IS DISTINCT FROM OLD.data_movimentacao
       OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id
       OR NEW.tipo IS DISTINCT FROM OLD.tipo
       OR NEW.origem IS DISTINCT FROM OLD.origem
       OR (OLD.origem = 'conciliacao' AND NEW.deleted_at IS DISTINCT FROM OLD.deleted_at) THEN
      RAISE EXCEPTION 'Lançamento de pagamento não se altera'
        USING ERRCODE = '42501', HINT = 'Se o pagamento veio do extrato, desfaça a conciliação na tela Conciliação.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  -- Saída ligada a uma conta pela API é pagamento manual: pede comprovante.
  IF NEW.conta_pagar_id IS NOT NULL AND NEW.tipo = 'saida' THEN
    NEW.origem := 'manual';
  END IF;
  RETURN NEW;
END
$function$
