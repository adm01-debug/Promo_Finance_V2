CREATE OR REPLACE FUNCTION public.eventos_reprocessar_entrada(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ok boolean;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_inbox i WHERE i.evento_id = p_evento_id) THEN
    RAISE EXCEPTION 'barramento: evento % não está na caixa de entrada', p_evento_id
      USING ERRCODE = '22023';
  END IF;

  v_ok := private.processar_evento_recebido(p_evento_id);
  RETURN v_ok;
END
$function$
