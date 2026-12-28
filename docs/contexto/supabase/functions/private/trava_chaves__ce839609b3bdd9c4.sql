CREATE OR REPLACE FUNCTION private.trava_chaves(p_chaves text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_chave text;
BEGIN
  FOR v_chave IN SELECT DISTINCT c FROM unnest(p_chaves) c ORDER BY 1 LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('alcada:' || v_chave, 0));
  END LOOP;
END
$function$
