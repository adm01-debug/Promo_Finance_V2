CREATE OR REPLACE FUNCTION public.sefaz_detect_stuck_cursors()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hour  timestamptz := date_trunc('hour', now());
  v_count integer := 0;
BEGIN
  WITH stuck AS (
    SELECT
      id, cnpj, ambiente::text AS ambiente, ultima_consulta,
      ultimo_status, circuit_open, retry_count
    FROM public.sefaz_dfe_cursor
    WHERE (ultima_consulta IS NULL OR ultima_consulta < now() - interval '6 hours')
       OR (circuit_open = true AND updated_at < now() - interval '2 hours')
  ),
  agregado AS (
    SELECT
      COALESCE(circuit_open, false)          AS circuito,
      count(*)::bigint                       AS total,
      (array_agg(id ORDER BY ultima_consulta NULLS FIRST))[1:5] AS amostras,
      jsonb_agg(jsonb_build_object(
        'cnpj', cnpj, 'ambiente', ambiente,
        'ultima_consulta', ultima_consulta,
        'ultimo_status', ultimo_status,
        'retry_count', retry_count
      )) AS detalhes
    FROM stuck
    GROUP BY COALESCE(circuit_open, false)
  )  , repetidos AS (
    -- Mesmo aviso ainda aberto: atualiza em vez de abrir outro a cada hora.
    UPDATE public.integrity_alerts x
       SET affected_count = a.total, sample_ids = a.amostras,
           metadata = jsonb_build_object('circuit_open', a.circuito, 'cursores', a.detalhes, 'visto_em', now())
      FROM agregado a
     WHERE x.domain = 'nfe_sefaz' AND x.resolved_at IS NULL
       AND x.invariant = CASE WHEN a.circuito THEN 'cursor_circuit_open' ELSE 'cursor_stalled' END
    RETURNING x.invariant
  ),
  normalizados AS (
    UPDATE public.integrity_alerts x
       SET resolved_at = now(), resolved_reason = 'A consulta à Receita voltou ao normal'
     WHERE x.domain = 'nfe_sefaz' AND x.resolved_at IS NULL AND x.invariant IN ('cursor_circuit_open', 'cursor_stalled')
       AND NOT EXISTS (SELECT 1 FROM agregado a
                        WHERE x.invariant = CASE WHEN a.circuito THEN 'cursor_circuit_open' ELSE 'cursor_stalled' END)
  )
  INSERT INTO public.integrity_alerts
    (domain, invariant, severity, alert_hour, affected_count, reason, sample_ids, metadata)
  SELECT
    'nfe_sefaz',
    CASE WHEN a.circuito THEN 'cursor_circuit_open' ELSE 'cursor_stalled' END,
    CASE WHEN a.circuito THEN 'critical' ELSE 'warning' END,
    v_hour,
    a.total,
    format('%s cursor(es) SEFAZ %s', a.total,
           CASE WHEN a.circuito THEN 'com circuito aberto ha mais de 2h'
                ELSE 'sem consulta ha mais de 6h' END),
    a.amostras,
    jsonb_build_object('circuit_open', a.circuito, 'cursores', a.detalhes)
  FROM agregado a
  WHERE NOT EXISTS (SELECT 1 FROM repetidos r
                     WHERE r.invariant = CASE WHEN a.circuito THEN 'cursor_circuit_open' ELSE 'cursor_stalled' END)
  ON CONFLICT (domain, invariant, alert_hour) DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$
