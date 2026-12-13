CREATE OR REPLACE FUNCTION public.eventos_reenfileirar(p_evento_id uuid, p_destino text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_status text;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;

  UPDATE public.outbox_entregas e
     SET status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = NULL
   WHERE e.evento_id = p_evento_id
     AND e.destino = p_destino
     AND e.status = 'morto'
  RETURNING e.status INTO v_status;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'barramento: entrega % para % não está morta (ou não existe)',
      p_evento_id, p_destino USING ERRCODE = '22023';
  END IF;
  RETURN v_status;
END
$function$
