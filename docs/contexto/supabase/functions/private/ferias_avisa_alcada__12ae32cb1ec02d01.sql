CREATE OR REPLACE FUNCTION private.ferias_avisa_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.situacao = 'marcada' AND NEW.fim >= CURRENT_DATE
     AND (TG_OP = 'INSERT' OR (NEW.inicio, NEW.fim, NEW.situacao) IS DISTINCT FROM (OLD.inicio, OLD.fim, OLD.situacao)) THEN
    PERFORM private.avisa_ausencia(COALESCE(u.auth_user_id, u.user_id), NEW.inicio, NEW.fim)
       FROM public.acesso_usuario u WHERE NEW.colaborador_id IN (u.colaborador_id, u.dp_colaborador_id);
  END IF;
  RETURN NEW;
END
$function$
