CREATE OR REPLACE FUNCTION public.fn_bitrix_stage_mappings_sync_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status_interno := COALESCE(NEW.status_interno, NEW.lalamove_status);
    NEW.lalamove_status := COALESCE(NEW.lalamove_status, NEW.status_interno);
  ELSIF NEW.status_interno IS DISTINCT FROM OLD.status_interno THEN
    NEW.lalamove_status := NEW.status_interno;
  ELSIF NEW.lalamove_status IS DISTINCT FROM OLD.lalamove_status THEN
    NEW.status_interno := NEW.lalamove_status;
  END IF;
  RETURN NEW;
END;
$function$
