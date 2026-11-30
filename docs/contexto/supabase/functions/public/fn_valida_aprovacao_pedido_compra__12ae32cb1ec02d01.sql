CREATE OR REPLACE FUNCTION public.fn_valida_aprovacao_pedido_compra()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.status = 'aprovado' AND OLD.status IS DISTINCT FROM 'aprovado' THEN
    IF NEW.user_id = auth.uid() THEN
      RAISE EXCEPTION 'Quem solicitou o pedido não pode aprovar o próprio pedido (segregação de funções).';
    END IF;
    NEW.aprovado_por := auth.uid();
    NEW.aprovado_em := now();
  END IF;

  IF NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM 'cancelado' THEN
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
  END IF;

  RETURN NEW;
END;
$function$
