CREATE OR REPLACE FUNCTION public.avisos_externos_situacao()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ultimo_ok timestamptz;
  v_desde timestamptz;
  v_n integer;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Apenas administradores' USING ERRCODE = '42501';
  END IF;
  SELECT max(a.notified_at) INTO v_ultimo_ok FROM public.performance_alerts a;
  SELECT min(a.created_at), count(*) INTO v_desde, v_n
    FROM public.performance_alerts a
   WHERE a.notified_channels IS NOT NULL AND a.notified_at IS NULL
     AND (v_ultimo_ok IS NULL OR a.created_at > v_ultimo_ok);
  RETURN jsonb_build_object('saindo', COALESCE(v_n, 0) = 0, 'sem_sair_desde', v_desde,
                            'tentativas', COALESCE(v_n, 0), 'ultimo_que_saiu', v_ultimo_ok);
END
$function$
