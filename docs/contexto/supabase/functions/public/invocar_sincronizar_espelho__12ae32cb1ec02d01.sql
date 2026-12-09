CREATE OR REPLACE FUNCTION public.invocar_sincronizar_espelho()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net', 'extensions'
AS $function$
DECLARE
  v_secret text;
  v_request_id bigint;
BEGIN
  SELECT valor
    INTO v_secret
    FROM public.integration_secrets
   WHERE chave = 'sincronizar_espelho'
   LIMIT 1;

  IF v_secret IS NULL OR length(v_secret) < 32 THEN
    RAISE EXCEPTION 'Secret sincronizar_espelho ausente ou inválido em integration_secrets';
  END IF;

  SELECT net.http_post(
    url := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/sincronizar-espelho-fontes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', v_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$function$
