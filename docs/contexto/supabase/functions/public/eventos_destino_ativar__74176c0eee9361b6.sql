CREATE OR REPLACE FUNCTION public.eventos_destino_ativar(p_nome text, p_ativo boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ativo boolean;
BEGIN
  IF NOT public.is_user_admin() THEN
    RAISE EXCEPTION 'barramento: somente admin' USING ERRCODE = '42501';
  END IF;
  IF p_ativo IS NULL THEN
    RAISE EXCEPTION 'barramento: ativo não pode ser nulo' USING ERRCODE = '22023';
  END IF;

  UPDATE public.evento_destinos d
     SET ativo = p_ativo
   WHERE d.nome = p_nome
  RETURNING d.ativo INTO v_ativo;

  IF v_ativo IS NULL THEN
    RAISE EXCEPTION 'barramento: destino % não existe', COALESCE(p_nome, '(vazio)')
      USING ERRCODE = '22023';
  END IF;
  RETURN v_ativo;
END
$function$
