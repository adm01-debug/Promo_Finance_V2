CREATE OR REPLACE FUNCTION private.compra_ja_ocorreu(p_pedido_numero text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.evento_inbox e
     WHERE e.tipo IN ('compra.criada', 'compra.emitida')
       AND jsonb_typeof(e.dados) = 'object'
       AND btrim(COALESCE(e.dados->>'pedido_numero', '')) = btrim(p_pedido_numero)
  );
$function$
