CREATE OR REPLACE FUNCTION private.oc_do_evento(p_ids jsonb, p_dados jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  v text := COALESCE(
    p_ids ->> 'supply_pedido_compra_id',
    p_dados #>> '{compra,id}',
    p_dados ->> 'supply_pedido_compra_id',
    p_dados ->> 'pedido_compra_id'
  );
BEGIN
  IF v IS NULL OR v !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN v::uuid;
END
$function$
