CREATE OR REPLACE FUNCTION public.validate_saved_filter_subscription_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.rate_limit_max < 1 OR NEW.rate_limit_max > 100 THEN
    RAISE EXCEPTION 'rate_limit_max deve estar entre 1 e 100 (recebido: %)', NEW.rate_limit_max;
  END IF;

  IF NEW.rate_limit_window_min < 1 OR NEW.rate_limit_window_min > 1440 THEN
    RAISE EXCEPTION 'rate_limit_window_min deve estar entre 1 e 1440 (recebido: %)',
      NEW.rate_limit_window_min;
  END IF;

  IF NOT (NEW.severidades_criticas <@ ARRAY['baixa','media','alta','critica']::text[]) THEN
    RAISE EXCEPTION 'severidades_criticas contém valor inválido: %', NEW.severidades_criticas;
  END IF;

  RETURN NEW;
END;
$function$
