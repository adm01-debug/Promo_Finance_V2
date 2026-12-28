-- Avisos que chegam e não se repetem (E156).
--
-- 1. O aviso leva a empresa da conta, não a do cadastro de quem recebe.
-- 2. O mesmo aviso não se repete enquanto a pessoa não leu; conta resolvida sai da lista.
-- 3. Problema que continua é um aviso só, atualizado, e não um novo por hora. Se não conseguiu sair,
--    tenta de novo a cada hora.
-- 4. O painel diário conta as rotinas de verdade.
-- 5. O administrador vê quando os avisos por e-mail não estão saindo.

-- 1. Empresa da conta -----------------------------------------------------------------------------
-- O nome vem antes de `trg_alertas_set_empresa`, que fica para o aviso sem conta.
CREATE OR REPLACE FUNCTION private.alerta_empresa_da_conta()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  NEW.empresa_id := COALESCE(NEW.empresa_id, private.empresa_da_entidade_financeira(NEW.entidade_tipo, NEW.entidade_id));
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.alerta_empresa_da_conta() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_alertas_empresa_da_conta ON public.alertas;
CREATE TRIGGER trg_alertas_empresa_da_conta BEFORE INSERT ON public.alertas
  FOR EACH ROW EXECUTE FUNCTION private.alerta_empresa_da_conta();

-- 2. Vencimento ---------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gerar_alertas_vencimento()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inseridos integer := 0;
BEGIN
  -- Conta resolvida, ou com o vencimento mudado: o aviso dela deixa de ficar pendente.
  UPDATE public.alertas a
     SET lido = true
   WHERE a.tipo = 'vencimento' AND a.lido IS NOT TRUE
     AND (EXISTS (SELECT 1 FROM public.contas_pagar c
                   WHERE c.id = a.entidade_id AND (c.deleted_at IS NOT NULL OR c.status IN ('pago', 'cancelado')
                         OR (a.mensagem LIKE '%com vencimento em __/__/____'
                             AND right(a.mensagem, 10) <> to_char(c.data_vencimento, 'DD/MM/YYYY'))))
       OR EXISTS (SELECT 1 FROM public.contas_receber c
                   WHERE c.id = a.entidade_id AND (c.deleted_at IS NOT NULL OR c.status IN ('recebido', 'pago', 'cancelado')
                         OR (a.mensagem LIKE '%com vencimento em __/__/____'
                             AND right(a.mensagem, 10) <> to_char(c.data_vencimento, 'DD/MM/YYYY')))));

  WITH preferencias AS (
    SELECT up.user_id,
           CASE
             WHEN up.payload->>'alertasVencimento' ~ '^[0-9]+$'
               THEN LEAST(7, GREATEST(1, (up.payload->>'alertasVencimento')::integer))
             ELSE 7
           END AS janela
    FROM public.user_preferences up
    WHERE up.key = 'configuracoes.sistema'
  ), titulos AS (
    SELECT cp.id, cp.empresa_id, cp.descricao AS titulo_desc, cp.valor,
           cp.data_vencimento, 'conta_pagar'::text AS entidade_tipo
    FROM public.contas_pagar cp
    WHERE cp.deleted_at IS NULL
      AND COALESCE(cp.status,'pendente') NOT IN ('pago','cancelado')
      AND cp.data_vencimento <= CURRENT_DATE + 60
    UNION ALL
    SELECT cr.id, cr.empresa_id, COALESCE(cr.numero_documento, 'Título a receber'), cr.valor,
           cr.data_vencimento, 'conta_receber'
    FROM public.contas_receber cr
    WHERE cr.deleted_at IS NULL
      AND COALESCE(cr.status,'pendente') NOT IN ('recebido','pago','cancelado')
      AND cr.data_vencimento <= CURRENT_DATE + 60
  ), destinos AS (
    SELECT t.*, ue.user_id,
      COALESCE(p.janela, 7) AS janela,
      CASE
        WHEN t.data_vencimento < CURRENT_DATE THEN 'critica'
        WHEN t.data_vencimento <= CURRENT_DATE + LEAST(3, COALESCE(p.janela, 7)) THEN 'alta'
        ELSE 'media'
      END AS prioridade
    FROM titulos t
    JOIN public.user_empresas ue
      ON ue.empresa_id = t.empresa_id AND COALESCE(ue.ativo, true)
    LEFT JOIN preferencias p ON p.user_id = ue.user_id
    WHERE t.data_vencimento <= CURRENT_DATE + COALESCE(p.janela, 7)
  ), novos AS (
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT d.user_id,
           d.empresa_id,
           'vencimento',
           CASE WHEN d.data_vencimento < CURRENT_DATE
                THEN 'Título vencido' ELSE 'Vencimento próximo' END,
           format('%s - R$ %s com vencimento em %s',
                  COALESCE(d.titulo_desc, 'Título'),
                  to_char(COALESCE(d.valor, 0), 'FM999G999G990D00'),
                  to_char(d.data_vencimento, 'DD/MM/YYYY')),
           d.prioridade,
           d.id,
           d.entidade_tipo,
           CASE WHEN d.entidade_tipo = 'conta_pagar' THEN '/contas-pagar' ELSE '/contas-receber' END
    FROM destinos d
    WHERE NOT EXISTS (
      SELECT 1 FROM public.alertas a
      WHERE a.user_id = d.user_id
        AND a.entidade_id = d.id
        AND a.tipo = 'vencimento'
        AND (a.created_at > now() - INTERVAL '24 hours'
             -- Ainda não lido e com a mesma gravidade: não repete. Venceu, avisa de novo.
             OR (a.lido IS NOT TRUE AND (a.prioridade = d.prioridade OR a.prioridade = 'critica')))
    )
    RETURNING 1
  )
  SELECT count(*)::integer INTO v_inseridos FROM novos;

  RETURN v_inseridos;
END;
$function$;

-- 3. Um aviso por problema -------------------------------------------------------------------------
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
$function$;

-- Vale para todas as rotinas que gravam aqui. O problema que continua atualiza o aviso aberto; entra
-- um novo, e o administrador é avisado de novo, quando:
--   * ficou mais grave;
--   * já faz sete dias que o aviso saiu;
--   * ele tinha sumido por dois dias e voltou.
-- O novo encerra o antigo. O aviso que ainda não conseguiu sair tenta de novo a cada hora.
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
$function$;
REVOKE ALL ON FUNCTION private.aviso_de_desempenho_sem_repetir() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_aviso_de_desempenho_sem_repetir ON public.performance_alerts;
CREATE TRIGGER trg_aviso_de_desempenho_sem_repetir BEFORE INSERT ON public.performance_alerts
  FOR EACH ROW EXECUTE FUNCTION private.aviso_de_desempenho_sem_repetir();
-- Nova tentativa do mesmo aviso, pelo mesmo caminho da primeira.
DROP TRIGGER IF EXISTS trg_aviso_de_desempenho_tenta_de_novo ON public.performance_alerts;
CREATE TRIGGER trg_aviso_de_desempenho_tenta_de_novo AFTER UPDATE OF metadata ON public.performance_alerts
  FOR EACH ROW WHEN (NEW.resolved_at IS NULL AND NEW.notified_at IS NULL
                     AND NEW.metadata ->> 'tentou_em' IS DISTINCT FROM OLD.metadata ->> 'tentou_em')
  EXECUTE FUNCTION public.notify_performance_alert_trigger();
CREATE INDEX IF NOT EXISTS performance_alerts_aberto_por_chave
  ON public.performance_alerts (source, alert_key, created_at DESC) WHERE resolved_at IS NULL;

-- O painel mostra pelo último sinal, e não pela abertura: problema de dias atrás que continua aparece.
CREATE OR REPLACE FUNCTION public.get_performance_alerts(p_days integer DEFAULT 7, p_severity text DEFAULT NULL::text, p_source text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, source text, alert_key text, alert_hour timestamp with time zone, severity text, reason text, current_value numeric, baseline_value numeric, ratio numeric, sample_count integer, query_snippet text, metadata jsonb, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem consultar alertas de performance.';
  END IF;

  RETURN QUERY
  SELECT a.id, a.source, a.alert_key, a.alert_hour, a.severity, a.reason,
         a.current_value, a.baseline_value, a.ratio, a.sample_count,
         a.query_snippet, a.metadata, a.created_at
  FROM public.performance_alerts a
  WHERE COALESCE((a.metadata ->> 'visto_em')::timestamptz, a.created_at) > now() - make_interval(days => GREATEST(p_days, 1))
    AND (p_severity IS NULL OR a.severity = p_severity)
    AND (p_source IS NULL OR a.source = p_source)
  ORDER BY
    CASE a.severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
    a.created_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_performance_alerts(p_days integer DEFAULT 7, p_severity text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_incluir_resolvidos boolean DEFAULT false)
 RETURNS TABLE(id uuid, source text, alert_key text, alert_hour timestamp with time zone, severity text, reason text, current_value numeric, baseline_value numeric, ratio numeric, sample_count integer, query_snippet text, metadata jsonb, created_at timestamp with time zone, resolved_at timestamp with time zone, resolved_reason text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem consultar alertas de performance.';
  END IF;

  RETURN QUERY
  SELECT a.id, a.source, a.alert_key, a.alert_hour, a.severity, a.reason,
         a.current_value, a.baseline_value, a.ratio, a.sample_count,
         a.query_snippet, a.metadata, a.created_at, a.resolved_at, a.resolved_reason
  FROM public.performance_alerts a
  WHERE COALESCE((a.metadata ->> 'visto_em')::timestamptz, a.created_at) > now() - make_interval(days => GREATEST(p_days, 1))
    AND (p_severity IS NULL OR a.severity = p_severity)
    AND (p_source IS NULL OR a.source = p_source)
    AND (COALESCE(p_incluir_resolvidos, false) OR a.resolved_at IS NULL)
  ORDER BY
    CASE WHEN a.resolved_at IS NULL THEN 0 ELSE 1 END,
    CASE a.severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
    a.created_at DESC
  LIMIT 500;
END;
$function$;

-- A rotina que voltou ao normal depois da última falha vista encerra o aviso dela.
CREATE OR REPLACE FUNCTION public.watch_cron_failures(p_lookback_minutes integer DEFAULT 90, p_stale_hours integer DEFAULT 36)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'cron', 'pg_catalog'
AS $function$
DECLARE
  v_lookback integer := LEAST(GREATEST(COALESCE(p_lookback_minutes, 90), 5), 10080);
  v_stale    integer := LEAST(GREATEST(COALESCE(p_stale_hours, 36), 2), 720);
  v_fail     integer := 0;
  v_stalled  integer := 0;
  v_nunca    integer := 0;
  v_resolv   integer := 0;
  v_started  timestamptz := clock_timestamp();
BEGIN
  -- 1) Falhas recentes, agregadas por job.
  WITH falhas AS (
    SELECT
      j.jobname,
      count(*)::numeric AS total,
      max(d.end_time)   AS ultima,
      (array_agg(d.return_message ORDER BY d.start_time DESC))[1] AS msg
    FROM cron.job_run_details d
    JOIN cron.job j ON j.jobid = d.jobid
    WHERE d.status = 'failed'
      AND d.start_time >= now() - make_interval(mins => v_lookback)
    GROUP BY j.jobname
  ), ins AS (
    INSERT INTO public.performance_alerts
      (source, alert_key, severity, reason, current_value, sample_count, metadata)
    SELECT
      'cron',
      'job_failed:' || f.jobname,
      'critical',
      format('Automação "%s" falhou %s vez(es) nos últimos %s min', f.jobname, f.total, v_lookback),
      f.total,
      f.total::int,
      jsonb_build_object(
        'jobname', f.jobname,
        'last_failure_at', f.ultima,
        'return_message', left(coalesce(f.msg, ''), 500)
      )
    FROM falhas f
    ON CONFLICT (source, alert_key, alert_hour) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::int INTO v_fail FROM ins;

  -- 2) Jobs sem execução, com tolerância derivada da expressão cron.
  WITH base AS (
    SELECT
      j.jobname,
      j.schedule,
      max(d.start_time) AS ultima,
      CASE
        WHEN split_part(j.schedule, ' ', 3) <> '*' THEN 24 * 35
        WHEN split_part(j.schedule, ' ', 5) <> '*' THEN 24 * 8
        WHEN split_part(j.schedule, ' ', 2) <> '*' THEN v_stale
        ELSE 3
      END AS tolerancia_h
    FROM cron.job j
    LEFT JOIN cron.job_run_details d ON d.jobid = j.jobid
    WHERE j.active
    GROUP BY j.jobname, j.schedule
  ),
  ins2 AS (
    INSERT INTO public.performance_alerts
      (source, alert_key, severity, reason, current_value, metadata)
    SELECT
      'cron',
      'job_stale:' || b.jobname,
      'warning',
      format('Automação "%s" (%s) sem execução há mais de %s h',
             b.jobname, b.schedule, b.tolerancia_h),
      round(EXTRACT(epoch FROM (now() - b.ultima)) / 3600.0, 2),
      jsonb_build_object(
        'jobname', b.jobname, 'schedule', b.schedule,
        'last_run_at', b.ultima, 'tolerancia_horas', b.tolerancia_h
      )
    FROM base b
    WHERE b.ultima IS NOT NULL
      AND b.ultima < now() - make_interval(hours => b.tolerancia_h)
    ON CONFLICT (source, alert_key, alert_hour) DO NOTHING
    RETURNING 1
  ),
  ins3 AS (
    INSERT INTO public.performance_alerts
      (source, alert_key, severity, reason, current_value, metadata)
    SELECT
      'cron',
      'job_never_ran:' || b.jobname,
      'info',
      format('Automação "%s" (%s) ainda não possui execução registrada',
             b.jobname, b.schedule),
      0,
      jsonb_build_object(
        'jobname', b.jobname, 'schedule', b.schedule,
        'tolerancia_horas', b.tolerancia_h
      )
    FROM base b
    WHERE b.ultima IS NULL
    ON CONFLICT (source, alert_key, alert_hour) DO NOTHING
    RETURNING 1
  )
  SELECT
    (SELECT count(*)::int FROM ins2),
    (SELECT count(*)::int FROM ins3)
  INTO v_stalled, v_nunca;

  -- 3) Encerramento automático: o alerta só existe enquanto o sintoma existir.
  --    Um job que voltou a rodar com sucesso depois do alerta deixa de ser incidente.
  WITH ultimo_ok AS (
    -- E-215: o sucesso precisa vir DEPOIS da última falha do job. Sem isso um
    -- sucesso antigo fecha o alerta de uma falha nova (o INSERT do passo 1 grava
    -- a hora atual em alert_hour; a falha real fica no passado).
    -- Agregado de uma varredura só (a subconsulta por linha varria
    -- cron.job_run_details inteira e estourava statement_timeout em produção).
    SELECT jobname, max(end_time) AS ok_em
    FROM (
      SELECT j.jobname, d.end_time, d.status,
             max(d.end_time) FILTER (WHERE d.status = 'failed')
               OVER (PARTITION BY j.jobid) AS ultima_falha
      FROM cron.job_run_details d
      JOIN cron.job j ON j.jobid = d.jobid
      WHERE d.status IN ('succeeded', 'failed')
    ) x
    WHERE status = 'succeeded'
      AND (ultima_falha IS NULL OR end_time >= ultima_falha)
    GROUP BY jobname
  ), fechados AS (
    UPDATE public.performance_alerts a
    SET resolved_at = now(),
        resolved_reason = format('Automação "%s" executou com sucesso em %s',
                                 u.jobname, to_char(u.ok_em, 'DD/MM/YYYY HH24:MI'))
    FROM ultimo_ok u
    WHERE a.source = 'cron'
      AND a.resolved_at IS NULL
      AND a.alert_key IN ('job_failed:' || u.jobname,
                          'job_stale:' || u.jobname,
                          'job_never_ran:' || u.jobname)
      AND u.ok_em > COALESCE((a.metadata ->> 'visto_em')::timestamptz, a.created_at)
      -- E-215: o alerta não pode nascer resolvido. Dentro da transação, now() é
      -- o mesmo valor que preencheu created_at, então esta condição é falsa para
      -- a linha recém-inserida: o alerta sobrevive pelo menos uma rodada.
      AND COALESCE((a.metadata ->> 'visto_em')::timestamptz, a.created_at) < now() - interval '1 minute'
      -- E-215: e não fecha se houve falha nova DEPOIS de ele ter sido levantado —
      -- é o que mantém visível a falha intermitente de job de alta frequência.
      AND NOT EXISTS (
        SELECT 1
        FROM cron.job_run_details d2
        JOIN cron.job j2 ON j2.jobid = d2.jobid
        WHERE j2.jobname = u.jobname
          AND d2.status = 'failed'
          AND d2.end_time > COALESCE((a.metadata ->> 'visto_em')::timestamptz, a.created_at)
      )
    RETURNING 1
  )
  SELECT count(*)::int INTO v_resolv FROM fechados;

  RETURN jsonb_build_object(
    'ok', true,
    'lookback_minutes', v_lookback,
    'stale_hours_default', v_stale,
    'novos_alertas_falha', v_fail,
    'novos_alertas_sem_execucao', v_stalled,
    'novos_alertas_nunca_executou', v_nunca,
    'alertas_encerrados', v_resolv,
    'duration_ms', round(EXTRACT(epoch FROM (clock_timestamp() - v_started)) * 1000)
  );
END;
$function$;

-- As repetições já gravadas ficam no histórico, encerradas; a mais nova de cada uma segue aberta.
UPDATE public.integrity_alerts a SET resolved_at = now(), resolved_reason = 'Repetição do mesmo aviso'
 WHERE a.resolved_at IS NULL AND EXISTS (SELECT 1 FROM public.integrity_alerts n
         WHERE n.domain = a.domain AND n.invariant = a.invariant AND n.resolved_at IS NULL AND n.created_at > a.created_at);
UPDATE public.performance_alerts a SET resolved_at = now(), resolved_reason = 'Repetição do mesmo aviso'
 WHERE a.resolved_at IS NULL AND EXISTS (SELECT 1 FROM public.performance_alerts n
         WHERE n.source = a.source AND n.alert_key = a.alert_key AND n.resolved_at IS NULL AND n.created_at > a.created_at);

-- 4. Rotinas automáticas ------------------------------------------------------------------------------
-- O servidor também consulta: antes era recusado, e o painel mostrava zero rotinas.
CREATE OR REPLACE FUNCTION public.get_cron_run_history(p_job_name text DEFAULT NULL::text, p_limit integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  runs jsonb;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 1000);
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem consultar execuções agendadas.';
  END IF;

  SELECT jsonb_agg(t) INTO runs
  FROM (
    SELECT r.jobid, j.jobname, r.runid, r.status,
           r.return_message, r.start_time, r.end_time
    FROM cron.job_run_details r
    JOIN cron.job j ON r.jobid = j.jobid
    WHERE (p_job_name IS NULL OR j.jobname = p_job_name)
    ORDER BY r.start_time DESC
    LIMIT v_limit
  ) t;

  RETURN COALESCE(runs, '[]'::jsonb);
END;
$function$;

CREATE OR REPLACE FUNCTION public.rotinas_do_dia()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('sucesso', count(*) FILTER (WHERE d.status = 'succeeded'),
                            'falha', count(*) FILTER (WHERE d.status = 'failed'))
    FROM cron.job_run_details d
   WHERE d.start_time > now() - interval '24 hours'
$function$;
REVOKE ALL ON FUNCTION public.rotinas_do_dia() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rotinas_do_dia() TO service_role;

-- Leitura "estou vivo", para o vigia que mora fora do Finance. Só horas: a do banco, a do último
-- disparo do agendador e a da última ronda boa do vigia interno. Nenhum dado do negócio.
CREATE OR REPLACE FUNCTION public.pulso()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('agora', now(), 'rotinas', jsonb_build_array(
    jsonb_build_object('nome', 'agendador', 'limite_minutos', 10, 'pausada', false,
      'ultima_boa', (SELECT d.start_time FROM cron.job_run_details d
                      WHERE d.start_time IS NOT NULL AND d.status <> 'failed' ORDER BY d.runid DESC LIMIT 1)),
    jsonb_build_object('nome', 'vigia_interno', 'limite_minutos', 90,
      'pausada', NOT EXISTS (SELECT 1 FROM cron.job j WHERE j.jobname = 'monitor-health-check' AND j.active),
      'ultima_boa', (SELECT l.executed_at FROM public.cron_job_logs l WHERE l.job_name = 'monitor-health' AND l.success
                      ORDER BY l.executed_at DESC LIMIT 1),
      'ultima_tentativa', (SELECT l.executed_at FROM public.cron_job_logs l WHERE l.job_name = 'monitor-health'
                            ORDER BY l.executed_at DESC LIMIT 1))))
$function$;
REVOKE ALL ON FUNCTION public.pulso() FROM PUBLIC, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pulso() TO anon;

-- 5. Os avisos estão saindo do sistema? --------------------------------------------------------------
-- Conta as tentativas depois do último envio que deu certo.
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
$function$;
REVOKE ALL ON FUNCTION public.avisos_externos_situacao() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avisos_externos_situacao() TO authenticated;

-- "Testar agora": grava um aviso de teste, que sai pelo mesmo caminho dos de verdade.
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
$function$;
REVOKE ALL ON FUNCTION public.testar_aviso_externo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.testar_aviso_externo() TO authenticated;

-- 6. Agendamentos fiscais da empresa de teste ----------------------------------------------------------
-- Tentavam sair a cada hora. Ficam desligados, com o motivo; nada é apagado.
ALTER TABLE public.relatorios_tributarios_agendados ADD COLUMN IF NOT EXISTS motivo_inativo text;
COMMENT ON COLUMN public.relatorios_tributarios_agendados.motivo_inativo IS 'Por que o agendamento foi desligado.';
UPDATE public.relatorios_tributarios_agendados
   SET ativo = false, motivo_inativo = 'Empresa de teste: agendamento de demonstração, desligado em 27/12/2026 por decisão da coordenação.'
 WHERE id IN ('ac2efd0e-045a-4fa2-a86a-586e38a19378', '33083ac2-c23b-4d87-b5ba-6eaa7e4ed048')
   AND empresa_id = '610db558-22b8-45e9-821f-f203cca01c3a' AND ativo;
