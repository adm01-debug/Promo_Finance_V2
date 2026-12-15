-- Painel admin "Saúde e segurança do banco" + "Manutenção" (SRE Command Center).
--
-- As funções gate_25..35, drop_old_partitions, run_daily_cleanup_with_logging e
-- backfill_empresa_id só têm EXECUTE para service_role: o front nunca as
-- alcançava (42501). Cada função abaixo é um wrapper fino SECURITY DEFINER que
-- exige `admin` no corpo (has_role), não aceita SQL livre e só devolve
-- metadados de catálogo / resultado de manutenção, nunca dado de empresa.
-- `internal_job_secret()` NÃO é exposta: continua só para service_role.
--
-- 1) get_db_gate_findings(p_gate): executa UM gate por vez (lista fechada).
-- 2) admin_tabelas_particionadas() / admin_preview_drop_old_partitions():
--    pré-visualização SOMENTE LEITURA do que drop_old_partitions removeria.
-- 3) admin_drop_old_partitions(): só executa com confirmação = nome da tabela.
-- 4) admin_run_daily_cleanup(): chama run_daily_cleanup_with_logging e devolve
--    a linha gravada em cron_job_logs.
-- 5) admin_backfill_empresa_id(): _dry_run = true por padrão; aplicar exige
--    p_confirmacao = 'APLICAR'. Execuções que alteram dado são auditadas em
--    cron_job_logs (job_name admin_*).
--
-- Correção junto: run_daily_cleanup_with_logging fazia
-- `(v_result->>'duration_ms')::INTEGER`, mas duration_ms é numeric com casas
-- decimais ('0.000') → 22P02 em TODA execução; o EXCEPTION então revertia a
-- limpeza e gravava success=false. Cast corrigido via numeric.

CREATE OR REPLACE FUNCTION public.run_daily_cleanup_with_logging()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_result JSONB;
  v_log_id UUID;
BEGIN
  INSERT INTO public.cron_job_logs (job_name, executed_at)
  VALUES ('daily_cleanup', now())
  RETURNING id INTO v_log_id;

  v_result := run_daily_cleanup();

  UPDATE public.cron_job_logs
  SET
    completed_at = now(),
    duration_ms = round((v_result->>'duration_ms')::numeric)::integer,
    result = v_result,
    success = (v_result->>'success')::BOOLEAN,
    error_message = v_result->>'error'
  WHERE id = v_log_id;

EXCEPTION WHEN OTHERS THEN
  UPDATE public.cron_job_logs
  SET
    completed_at = now(),
    success = FALSE,
    error_message = SQLERRM
  WHERE id = v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.run_daily_cleanup_with_logging() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_daily_cleanup_with_logging() TO service_role;

-- 1) Gates -------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_db_gate_findings(p_gate text)
RETURNS TABLE(gate text, objeto text, detalhe text, extra text, motivo text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;

  CASE p_gate
    WHEN '25' THEN
      RETURN QUERY SELECT '25'::text, g.tabela, g.policy_name, (g.cmd || ' · ' || g.vinculo)::text, NULL::text
        FROM public.gate_25_policies_sem_tenant() g;
    WHEN '27' THEN
      RETURN QUERY SELECT '27'::text, g.funcao, g.argumentos, NULL::text, g.motivo
        FROM public.gate_27_secdef_sem_search_path() g;
    WHEN '29' THEN
      RETURN QUERY SELECT '29'::text, g.funcao, g.tabelas, NULL::text, NULL::text
        FROM public.gate_29_rpc_sem_escopo_empresa() g;
    WHEN '30' THEN
      RETURN QUERY SELECT '30'::text, g.objeto, g.tipo, NULL::text, g.motivo
        FROM public.gate_30_views_inseguras() g;
    WHEN '31' THEN
      RETURN QUERY SELECT '31'::text, g.tabela, NULL::text, NULL::text, g.motivo
        FROM public.gate_31_tenant_sem_indice() g;
    WHEN '32' THEN
      RETURN QUERY SELECT '32'::text, g.objeto, g.coluna, NULL::text, g.motivo
        FROM public.gate_32_pii_sem_mascara() g;
    WHEN '33' THEN
      RETURN QUERY SELECT '33'::text, g.tabela, g.indice_redundante, g.indice_equivalente, g.motivo
        FROM public.gate_33_indices_redundantes() g;
    WHEN '34' THEN
      RETURN QUERY SELECT '34'::text, g.tabela, g.indice,
          (g.dias_observados || ' dias observados · ' || g.tamanho_kb || ' KB')::text, NULL::text
        FROM public.gate_34_indices_nao_utilizados() g;
    WHEN '35' THEN
      RETURN QUERY SELECT '35'::text, g.tabela, g.coluna_temporal, g.tamanho, NULL::text
        FROM public.gate_35_tabelas_sem_retencao() g;
    ELSE
      RAISE EXCEPTION 'Gate desconhecido: %', p_gate USING ERRCODE = '22023';
  END CASE;
END;
$$;

REVOKE ALL ON FUNCTION public.get_db_gate_findings(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_db_gate_findings(text) TO authenticated;

-- 2) Partições: listagem e pré-visualização (somente leitura) ----------------
CREATE OR REPLACE FUNCTION public.admin_tabelas_particionadas()
RETURNS TABLE(tabela text, particoes integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT parent.relname::text, count(i.inhrelid)::integer
    FROM pg_class parent
    JOIN pg_namespace n ON n.oid = parent.relnamespace
    LEFT JOIN pg_inherits i ON i.inhparent = parent.oid
    WHERE n.nspname = 'public' AND parent.relkind = 'p'
    GROUP BY parent.relname
    ORDER BY parent.relname;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_tabelas_particionadas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_tabelas_particionadas() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_preview_drop_old_partitions(p_table text, p_retention_months integer)
RETURNS TABLE(particao text, limite_superior date, tamanho_bytes bigint, sera_removida boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_cutoff date;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF p_retention_months IS NULL OR p_retention_months < 1 THEN
    RAISE EXCEPTION 'retention_months deve ser >= 1' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = p_table AND c.relkind = 'p'
  ) THEN
    RAISE EXCEPTION 'Tabela particionada não encontrada: %', p_table USING ERRCODE = '22023';
  END IF;

  v_cutoff := (date_trunc('month', now()) - make_interval(months => p_retention_months))::date;

  -- Mesma regra de drop_old_partitions: pula a partição DEFAULT e remove as
  -- cujo limite superior (TO ('AAAA-MM-DD')) é <= corte.
  RETURN QUERY
    SELECT s.relname, s.upper_bound, s.tamanho,
           (s.upper_bound IS NOT NULL AND s.upper_bound <= v_cutoff)
    FROM (
      SELECT c.relname::text AS relname,
             (regexp_match(pg_get_expr(c.relpartbound, c.oid), $re$TO \('([0-9]{4}-[0-9]{2}-[0-9]{2})$re$))[1]::date AS upper_bound,
             pg_total_relation_size(c.oid) AS tamanho
      FROM pg_class parent
      JOIN pg_namespace n ON n.oid = parent.relnamespace
      JOIN pg_inherits i ON i.inhparent = parent.oid
      JOIN pg_class c ON c.oid = i.inhrelid
      WHERE n.nspname = 'public' AND parent.relname = p_table
        AND pg_get_expr(c.relpartbound, c.oid) NOT ILIKE '%DEFAULT%'
    ) s
    ORDER BY s.upper_bound NULLS LAST, s.relname;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_preview_drop_old_partitions(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_preview_drop_old_partitions(text, integer) TO authenticated;

-- 3) Remoção de partições antigas (destrutivo, com confirmação) --------------
CREATE OR REPLACE FUNCTION public.admin_drop_old_partitions(
  p_table text, p_retention_months integer, p_confirmacao text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_inicio timestamptz := clock_timestamp();
  v_result jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF p_confirmacao IS DISTINCT FROM p_table THEN
    RAISE EXCEPTION 'Confirmação inválida: digite o nome da tabela (%)', p_table USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = p_table AND c.relkind = 'p'
  ) THEN
    RAISE EXCEPTION 'Tabela particionada não encontrada: %', p_table USING ERRCODE = '22023';
  END IF;

  v_result := public.drop_old_partitions(p_table, p_retention_months);

  INSERT INTO public.cron_job_logs (job_name, executed_at, completed_at, duration_ms, result, success)
  VALUES (
    'admin_drop_old_partitions', now(), clock_timestamp(),
    round(extract(milliseconds FROM clock_timestamp() - v_inicio))::integer,
    v_result || jsonb_build_object('usuario', (SELECT auth.uid()), 'retention_months', p_retention_months),
    true
  );

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_drop_old_partitions(text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_drop_old_partitions(text, integer, text) TO authenticated;

-- 4) Limpeza diária manual ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_run_daily_cleanup()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_log jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;

  PERFORM public.run_daily_cleanup_with_logging();

  -- now() é o início da transação: é o executed_at gravado pela função acima.
  SELECT to_jsonb(l) INTO v_log
  FROM public.cron_job_logs l
  WHERE l.job_name = 'daily_cleanup' AND l.executed_at = now()
  ORDER BY l.created_at DESC
  LIMIT 1;

  RETURN v_log;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_run_daily_cleanup() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_run_daily_cleanup() TO authenticated;

-- 5) Backfill de empresa_id (dry-run por padrão) -----------------------------
CREATE OR REPLACE FUNCTION public.admin_backfill_empresa_id(
  _dry_run boolean DEFAULT true, p_confirmacao text DEFAULT NULL
)
RETURNS TABLE(tabela text, estrategia text, registros_ajustados bigint, pendentes bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_inicio timestamptz := clock_timestamp();
  v_rows jsonb;
BEGIN
  IF NOT has_role((SELECT auth.uid()), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Acesso restrito a administradores' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(_dry_run, true) AND p_confirmacao IS DISTINCT FROM 'APLICAR' THEN
    RAISE EXCEPTION 'Confirmação inválida: digite APLICAR para gravar o backfill' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb) INTO v_rows
  FROM public.backfill_empresa_id(coalesce(_dry_run, true)) b;

  IF NOT coalesce(_dry_run, true) THEN
    INSERT INTO public.cron_job_logs (job_name, executed_at, completed_at, duration_ms, result, success)
    VALUES (
      'admin_backfill_empresa_id', now(), clock_timestamp(),
      round(extract(milliseconds FROM clock_timestamp() - v_inicio))::integer,
      jsonb_build_object('usuario', (SELECT auth.uid()), 'tabelas', v_rows),
      true
    );
  END IF;

  RETURN QUERY
    SELECT x->>'tabela', x->>'estrategia',
           (x->>'registros_ajustados')::bigint, (x->>'pendentes')::bigint
    FROM jsonb_array_elements(v_rows) x;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_backfill_empresa_id(boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_backfill_empresa_id(boolean, text) TO authenticated;
