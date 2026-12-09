CREATE OR REPLACE FUNCTION public.eventos_painel_fila(p_status text DEFAULT NULL::text, p_limite integer DEFAULT 100)
 RETURNS TABLE(evento_id uuid, destino text, status text, tentativas integer, proxima_tentativa_em timestamp with time zone, reservado_em timestamp with time zone, entregue_em timestamp with time zone, ultimo_erro text, tipo text, origem text, ocorrido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('pendente', 'enviando', 'entregue', 'morto') THEN
    RAISE EXCEPTION 'barramento: status inválido (%)', p_status USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT e.evento_id, e.destino, e.status, e.tentativas,
         e.proxima_tentativa_em, e.reservado_em, e.entregue_em, e.ultimo_erro,
         o.tipo, o.origem, o.ocorrido_em
    FROM public.outbox_entregas e
    JOIN public.outbox o ON o.evento_id = e.evento_id
   WHERE p_status IS NULL OR e.status = p_status
   ORDER BY e.proxima_tentativa_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END
$function$
