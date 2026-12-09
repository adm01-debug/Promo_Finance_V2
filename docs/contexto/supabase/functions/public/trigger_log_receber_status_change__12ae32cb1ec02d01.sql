CREATE OR REPLACE FUNCTION public.trigger_log_receber_status_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    PERFORM public.registrar_evento_receber(
      NEW.id, 'criacao', '{}'::jsonb, 'criacao', 'Titulo criado no sistema'
    );
  ELSIF (OLD.status IS DISTINCT FROM NEW.status) THEN
    PERFORM public.registrar_evento_receber(
      NEW.id,
      'status_change',
      jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status),
      'status_change',
      format('Status alterado de %s para %s', OLD.status, NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$function$
