CREATE OR REPLACE FUNCTION public.registro_operacional_evento_carimba()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
BEGIN
  IF v_uid IS NOT NULL THEN
    NEW.autor_id := v_uid;
    NEW.criado_em := now();
  END IF;
  RETURN NEW;
END;
$function$
