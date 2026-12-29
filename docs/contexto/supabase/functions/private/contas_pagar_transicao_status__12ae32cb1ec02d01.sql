CREATE OR REPLACE FUNCTION private.contas_pagar_transicao_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- Pagamento desfeito com confirmação: a conta volta a ficar em aberto.
  IF current_setting('app.desfazer_pagamento', true) = NEW.id::text
     AND OLD.status IN ('pago', 'parcial') AND NEW.status IN ('pendente', 'vencido', 'parcial') THEN
    RETURN NEW;
  END IF;

  -- O desconto que tinha zerado a parcela diminuiu: ela volta a ser devida.
  IF current_setting('app.ajuste_da_compra', true) = NEW.id::text AND OLD.status = 'cancelado' AND NEW.status = 'pendente' THEN
    RETURN NEW;
  END IF;

  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['pago','parcial','cancelado','vencido']
    WHEN 'vencido'  THEN ARRAY['pago','parcial','cancelado','pendente']
    WHEN 'parcial'  THEN ARRAY['pago','cancelado','pendente','vencido']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['pago','parcial','cancelado','vencido','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_pagar: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '.';
  END IF;

  RETURN NEW;
END;
$function$
