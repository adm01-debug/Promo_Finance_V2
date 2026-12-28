CREATE OR REPLACE FUNCTION private.movimentacao_desfeita_protegida()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(auth.uid(), NEW.created_by);
  ELSIF OLD.estorno_de IS NOT NULL OR OLD.conta_pagar_desfeita_id IS NOT NULL THEN
    RAISE EXCEPTION 'Pagamento desfeito não se altera' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.estorno_de IS NOT NULL OR NEW.conta_pagar_desfeita_id IS NOT NULL OR NEW.origem = 'estorno' THEN
    RAISE EXCEPTION 'Pagamento só se desfaz com pedido e confirmação' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Quem registrou o lançamento não muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
