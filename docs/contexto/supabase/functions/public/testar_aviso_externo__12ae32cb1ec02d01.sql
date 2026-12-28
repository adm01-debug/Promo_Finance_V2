CREATE OR REPLACE FUNCTION public.testar_aviso_externo()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Apenas administradores' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('testar_aviso_externo', 0));
  IF EXISTS (SELECT 1 FROM public.performance_alerts a
              WHERE a.alert_key LIKE 'teste:%' AND a.created_at > now() - interval '1 minute') THEN
    RAISE EXCEPTION 'Espere um minuto para testar de novo' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.performance_alerts (source, alert_key, severity, reason, current_value, resolved_at, resolved_reason)
  VALUES ('cron', 'teste:' || extract(epoch FROM clock_timestamp())::bigint, 'warning',
          'Teste do aviso por e-mail, pedido na tela', 0, now(), 'Teste')
  RETURNING id INTO v_id;
  RETURN v_id;
END
$function$
