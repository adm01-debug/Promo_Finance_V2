CREATE OR REPLACE FUNCTION private.contas_pagar_campos_do_banco()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role')
     AND (NEW.valor_ajuste_conciliacao IS DISTINCT FROM OLD.valor_ajuste_conciliacao
          OR COALESCE(NEW.valor_pago, 0) < COALESCE(OLD.valor_pago, 0)
          OR (OLD.status IN ('pago', 'parcial') AND NEW.status IN ('pendente', 'vencido'))
          OR (OLD.status = 'pago' AND NEW.status = 'parcial')
          OR (NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento
              AND OLD.data_pagamento IS NOT NULL
              AND (OLD.status IN ('pago', 'parcial') OR COALESCE(OLD.valor_pago, 0) > 0))) THEN
    RAISE EXCEPTION 'Pagamento feito não se edita na conta'
      USING ERRCODE = '42501',
            HINT = 'Se o pagamento veio do extrato, desfaça a conciliação na tela Conciliação.';
  END IF;
  RETURN NEW;
END
$function$
