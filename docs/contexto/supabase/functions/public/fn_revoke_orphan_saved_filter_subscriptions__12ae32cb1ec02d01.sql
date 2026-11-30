CREATE OR REPLACE FUNCTION public.fn_revoke_orphan_saved_filter_subscriptions()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_row record;
BEGIN
  IF TG_TABLE_NAME = 'saved_filters' THEN
    FOR v_row IN
      SELECT s.id, s.user_id FROM public.saved_filter_subscriptions s
      WHERE s.saved_filter_id = COALESCE(NEW.id, OLD.id)
    LOOP
      IF NOT public.can_access_saved_filter(v_row.user_id, COALESCE(NEW.id, OLD.id)) THEN
        DELETE FROM public.saved_filter_subscriptions WHERE id = v_row.id;
      END IF;
    END LOOP;
  ELSIF TG_TABLE_NAME = 'user_empresas' THEN
    FOR v_row IN
      SELECT s.id, s.saved_filter_id FROM public.saved_filter_subscriptions s
      JOIN public.saved_filters sf ON sf.id = s.saved_filter_id
      WHERE s.user_id = COALESCE(NEW.user_id, OLD.user_id) AND sf.is_shared
    LOOP
      IF NOT public.can_access_saved_filter(COALESCE(NEW.user_id, OLD.user_id), v_row.saved_filter_id) THEN
        DELETE FROM public.saved_filter_subscriptions WHERE id = v_row.id;
      END IF;
    END LOOP;
  END IF;
  RETURN NULL;
END;
$function$
