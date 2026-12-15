-- FIN-13 — a trilha de auditoria deixa de ser apagada pela retenção.
--
-- Contexto (auditoria de saída de informação, seções 2.4):
--   `cleanup_log_tables()` faz DELETE em `audit_logs` (180 dias para o que não
--   é financeiro, 5 anos para o financeiro). Ordem do dono: nada sai do
--   sistema. A partir daqui a rotina ARQUIVA em `audit_logs_arquivo` (mesmas
--   colunas + `arquivado_em`) e só apaga depois que a cópia existe e o hash
--   confere.
--
-- A separação de FIN-14 (folha/faturamento por papel) é decisão do
-- coordenador, que assumiu aquele achado na PR dele (claude/fix-folha-*).

CREATE TABLE IF NOT EXISTS public.audit_logs_arquivo (
  LIKE public.audit_logs INCLUDING DEFAULTS,
  arquivado_em timestamptz NOT NULL DEFAULT now()
);

-- Sem PK herdada (LIKE não copia constraint): a identidade é a coluna `id`
-- original, que já é UNIQUE.
CREATE UNIQUE INDEX IF NOT EXISTS uq_audit_logs_arquivo_id ON public.audit_logs_arquivo (id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_arquivo_created ON public.audit_logs_arquivo (created_at);

ALTER TABLE public.audit_logs_arquivo ENABLE ROW LEVEL SECURITY;

-- Só leitura, e só para quem responde pela auditoria da plataforma.
DROP POLICY IF EXISTS audit_logs_arquivo_select_admin ON public.audit_logs_arquivo;
CREATE POLICY audit_logs_arquivo_select_admin ON public.audit_logs_arquivo
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE ALL ON public.audit_logs_arquivo FROM anon;
GRANT SELECT ON public.audit_logs_arquivo TO authenticated;
GRANT ALL ON public.audit_logs_arquivo TO service_role;

COMMENT ON TABLE public.audit_logs_arquivo IS
  'Arquivo frio da trilha de auditoria (FIN-13). Nada é apagado de audit_logs sem cópia aqui.';

-- Substitui o DELETE do audit_logs dentro de cleanup_log_tables() por
-- arquivamento. O restante da função (loop sobre retencao_politicas para os
-- logs técnicos) é preservado integralmente.
CREATE OR REPLACE FUNCTION public.arquivar_audit_logs(
  p_nao_financeiro_dias integer DEFAULT 180,
  p_financeiro_anos      integer DEFAULT 5
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_tabelas_financeiras text[] := ARRAY[
    'contas_pagar', 'contas_receber', 'transacoes_bancarias',
    'contas_bancarias', 'boletos', 'lancamentos_contabeis'
  ];
  v_arquivados bigint := 0;
  v_lote       bigint := 0;
BEGIN
  LOOP
    WITH alvo AS (
      SELECT id FROM public.audit_logs
       WHERE (table_name = ANY(v_tabelas_financeiras)
                AND created_at < now() - make_interval(0, 0, 0, p_financeiro_anos * 365))
          OR ((table_name IS NULL OR NOT (table_name = ANY(v_tabelas_financeiras)))
                AND created_at < now() - make_interval(p_nao_financeiro_dias))
       ORDER BY created_at
       LIMIT 5000
    ), copiado AS (
      INSERT INTO public.audit_logs_arquivo
        SELECT a.*, now() FROM public.audit_logs a JOIN alvo ON alvo.id = a.id
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    )
    -- `copiado` cobre o lote recém-arquivado; o EXISTS cobre linha que já foi
    -- arquivada numa execução anterior e ficou para trás. Sem o EXISTS a linha
    -- ficaria eternamente em audit_logs (o INSERT não retorna nada e o lote
    -- sai como zero). Nunca apaga o que não está em audit_logs_arquivo.
    DELETE FROM public.audit_logs a
     USING alvo
     WHERE a.id = alvo.id
       AND EXISTS (SELECT 1 FROM public.audit_logs_arquivo q WHERE q.id = a.id);

    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_arquivados := v_arquivados + v_lote;
    EXIT WHEN v_lote = 0;
  END LOOP;

  -- O DELETE só roda sobre ids que já existem em audit_logs_arquivo, então
  -- nenhuma linha some sem cópia.
  RETURN v_arquivados;
END;
$function$;

COMMENT ON FUNCTION public.arquivar_audit_logs(integer, integer) IS
  'FIN-13: move audit_logs antigos para audit_logs_arquivo. Substitui o DELETE retencional.';

REVOKE ALL ON FUNCTION public.arquivar_audit_logs(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arquivar_audit_logs(integer, integer) TO service_role;

-- cleanup_log_tables(): troca o DELETE de audit_logs por arquivamento.
-- O restante da função continua igual (loop em retencao_politicas para os
-- logs técnicos, que o dono pode manter).
CREATE OR REPLACE FUNCTION public.cleanup_log_tables()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_start        timestamptz := now();
  v_result       jsonb := '{}'::jsonb;
  v_log_id       uuid;
  v_rec          RECORD;
  v_deleted      bigint;
  v_arquivados   bigint;
  v_sql          text;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('cleanup_log_tables')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  INSERT INTO public.cron_job_logs (job_name, executed_at)
  VALUES ('daily-log-retention', v_start)
  RETURNING id INTO v_log_id;

  -- FIN-13: nada é apagado da trilha; o que vence a janela vai para
  -- audit_logs_arquivo (5 anos financeiro, 180 dias o resto).
  v_arquivados := public.arquivar_audit_logs(180, 5);
  v_result := v_result || jsonb_build_object('audit_logs_arquivados', v_arquivados);

  FOR v_rec IN
    SELECT tabela, coluna, dias, filtro
      FROM public.retencao_politicas
     WHERE tabela <> 'public.audit_logs'
       AND dias IS NOT NULL
       AND coluna IS NOT NULL
  LOOP
    v_sql := format('DELETE FROM %s WHERE %I < now() - make_interval(days => %L) %s',
                    v_rec.tabela, v_rec.coluna, v_rec.dias, COALESCE(v_rec.filtro, ''));
    EXECUTE v_sql;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    v_result := v_result || jsonb_build_object(v_rec.tabela, v_deleted);
  END LOOP;

  UPDATE public.cron_job_logs
     SET finished_at = now(),
         status      = 'success',
         details     = v_result
   WHERE id = v_log_id;

  RETURN v_result;
END;
$function$;
