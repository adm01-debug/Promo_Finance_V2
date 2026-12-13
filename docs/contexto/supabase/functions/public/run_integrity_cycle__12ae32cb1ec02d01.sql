CREATE OR REPLACE FUNCTION public.run_integrity_cycle()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_core   jsonb := '{}'::jsonb;
  v_nfe    jsonb := '{}'::jsonb;
  v_sefaz  jsonb := '{}'::jsonb;
  v_trib   jsonb := '{}'::jsonb;
  v_esc    jsonb := '{}'::jsonb;
  v_closed integer := 0;
BEGIN
  BEGIN
    v_core := public.check_integrity_invariants();
  EXCEPTION WHEN OTHERS THEN
    v_core := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  IF COALESCE((v_core->>'success')::boolean, false) THEN
    v_closed := v_closed + public.close_stale_integrity_alerts(
      (v_core->>'alert_hour')::timestamptz, ARRAY['financeiro'], interval '0'
    );
  END IF;

  BEGIN
    v_nfe := public.check_nfe_xml_path_invariants();
  EXCEPTION WHEN OTHERS THEN
    v_nfe := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  IF (v_nfe->>'alert_hour') IS NOT NULL THEN
    v_closed := v_closed + public.close_stale_integrity_alerts(
      (v_nfe->>'alert_hour')::timestamptz, ARRAY['nfe'], interval '0'
    );
  END IF;

  BEGIN
    v_sefaz := public.sefaz_run_observability_checks();
    v_closed := v_closed + public.close_stale_integrity_alerts(
      date_trunc('hour', now()), ARRAY['nfe_sefaz'], interval '3 hours'
    );
  EXCEPTION WHEN OTHERS THEN
    v_sefaz := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  BEGIN
    v_trib := public.check_catalogos_tributarios_invariants();
    IF COALESCE((v_trib->>'success')::boolean, false) THEN
      v_closed := v_closed + public.close_stale_integrity_alerts(
        (v_trib->>'alert_hour')::timestamptz, ARRAY['tributario'], interval '0'
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_trib := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  BEGIN
    v_esc := public.escalate_stale_integrity_alerts(interval '24 hours');
  EXCEPTION WHEN OTHERS THEN
    v_esc := jsonb_build_object('success', false, 'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;

  RETURN COALESCE(v_core, '{}'::jsonb) || jsonb_build_object(
    'nfe_xml', v_nfe,
    'sefaz', v_sefaz,
    'tributario', v_trib,
    'escalonamento', v_esc,
    'alertas_encerrados', v_closed
  );
END;
$function$
