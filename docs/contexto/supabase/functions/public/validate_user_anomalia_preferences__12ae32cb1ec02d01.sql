CREATE OR REPLACE FUNCTION public.validate_user_anomalia_preferences()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.toast_duracao_segundos < 3 OR NEW.toast_duracao_segundos > 30 THEN
    RAISE EXCEPTION 'toast_duracao_segundos deve estar entre 3 e 30 segundos (recebido: %)',
      NEW.toast_duracao_segundos;
  END IF;

  IF NOT (NEW.toast_severidades_ativas <@ ARRAY['baixa','media','alta','critica']::text[]) THEN
    RAISE EXCEPTION 'toast_severidades_ativas contém valor inválido: %', NEW.toast_severidades_ativas;
  END IF;

  RETURN NEW;
END;
$function$
