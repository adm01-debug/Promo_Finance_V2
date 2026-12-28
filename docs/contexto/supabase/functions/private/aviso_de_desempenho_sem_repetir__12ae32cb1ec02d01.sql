CREATE OR REPLACE FUNCTION private.aviso_de_desempenho_sem_repetir()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c_peso constant jsonb := '{"info": 1, "warning": 2, "critical": 3}';
BEGIN
  UPDATE public.performance_alerts a
     SET current_value = COALESCE(NEW.current_value, a.current_value), ratio = COALESCE(NEW.ratio, a.ratio),
         sample_count = COALESCE(NEW.sample_count, a.sample_count), reason = NEW.reason,
         metadata = COALESCE(a.metadata, '{}'::jsonb) || COALESCE(NEW.metadata, '{}'::jsonb)
                    || jsonb_build_object('visto_em', now(), 'vezes', COALESCE((a.metadata ->> 'vezes')::int, 1) + 1)
                    || CASE WHEN a.notified_at IS NULL AND a.severity <> 'info'
                             AND COALESCE((a.metadata ->> 'tentou_em')::timestamptz, a.created_at) < now() - interval '50 minutes'
                            THEN jsonb_build_object('tentou_em', now()) ELSE '{}'::jsonb END
   WHERE a.id = (SELECT x.id FROM public.performance_alerts x
                  WHERE x.source = NEW.source AND x.alert_key = NEW.alert_key AND x.resolved_at IS NULL
                    AND COALESCE(x.notified_at, now()) > now() - interval '7 days'
                    AND COALESCE((x.metadata ->> 'visto_em')::timestamptz, x.created_at) > now() - interval '2 days'
                    AND (c_peso ->> x.severity)::int >= (c_peso ->> NEW.severity)::int
                  ORDER BY x.created_at DESC LIMIT 1);
  IF FOUND THEN
    RETURN NULL;
  END IF;
  UPDATE public.performance_alerts x SET resolved_at = now(), resolved_reason = 'Substituído por um aviso mais novo'
   WHERE x.source = NEW.source AND x.alert_key = NEW.alert_key AND x.resolved_at IS NULL
     AND x.alert_hour IS DISTINCT FROM NEW.alert_hour;
  RETURN NEW;
END
$function$
