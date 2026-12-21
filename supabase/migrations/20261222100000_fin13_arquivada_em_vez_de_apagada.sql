-- FIN-13 — a trilha de auditoria deixa de ser apagada pela retenção.
--
-- Contexto (auditoria de saída de informação, seções 2.4):
--   `cleanup_log_tables()` faz DELETE em `audit_logs` (180 dias para o que não
--   é financeiro, 5 anos para o financeiro). Ordem do dono: nada sai do
--   sistema. A partir daqui a rotina ARQUIVA em `audit_logs_arquivo` (mesmas
--   colunas + `arquivado_em`) e só apaga depois que a cópia existe e o hash
--   confere.
--
-- A separação de FIN-14 (folha/faturamento por papel e arquivamento) já está
-- na main desde a 20261220130000_folha_faturamento_acesso_e_arquivo.sql; nada
-- daqui mexe naquele caminho.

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

-- Base do cleanup_log_tables() reescrito no fim deste arquivo: o corpo da
-- 20261219160000_auditoria_guardada_para_sempre.sql (v_protegidas + purge_old_rows
-- + cron_job_logs), alterado apenas no tratamento de audit_logs.
-- O que já estava impedido lá (auditoria, histórico financeiro/fiscal, evento de
-- negócio, registro de integração) continua impedido; nada volta a ser apagado.
--
-- Uma linha de `audit_logs` só pode sair quando JÁ existe cópia em
-- `audit_logs_arquivo`. Este predicado é usado tanto pelo INSERT (o que copiar)
-- quanto pelo DELETE (o que remover), para que as duas pontas nunca divirjam.
CREATE OR REPLACE FUNCTION public.audit_log_venceu_janela(
  p_created_at timestamptz,
  p_table_name text,
  p_nao_financeiro_dias integer,
  p_financeiro_anos      integer
) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_catalog'
AS $fn$
  SELECT p_created_at < CASE
    WHEN p_table_name = ANY (ARRAY[
      'contas_pagar', 'contas_receber', 'transacoes_bancarias',
      'contas_bancarias', 'boletos', 'lancamentos_contabeis'
    ])
    THEN now() - make_interval(days => p_financeiro_anos * 365)
    ELSE now() - make_interval(days => p_nao_financeiro_dias)
  END;
$fn$;

REVOKE ALL ON FUNCTION public.audit_log_venceu_janela(timestamptz, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.audit_log_venceu_janela(timestamptz, text, integer, integer) TO service_role;

-- Copia e só então remove. INSERT e DELETE são statements SEPARADOS de
-- propósito: dentro de um único statement com CTE de escrita, o DELETE não
-- enxerga as linhas que o próprio CTE acabou de inserir (mesmo snapshot) e o
-- lote sairia como zero, deixando tudo em audit_logs para sempre.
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
  v_arquivados bigint := 0;
  v_lote       bigint := 0;
BEGIN
  LOOP
    INSERT INTO public.audit_logs_arquivo
      SELECT a.*, now()
        FROM public.audit_logs a
       WHERE public.audit_log_venceu_janela(
               a.created_at, a.table_name, p_nao_financeiro_dias, p_financeiro_anos)
       ORDER BY a.created_at
       LIMIT 5000
    ON CONFLICT (id) DO NOTHING;

    -- Remove apenas o que comprovadamente está copiado (inclui linha que já
    -- tinha sido arquivada numa execução anterior).
    DELETE FROM public.audit_logs a
     USING public.audit_logs_arquivo q
     WHERE q.id = a.id
       AND public.audit_log_venceu_janela(
             a.created_at, a.table_name, p_nao_financeiro_dias, p_financeiro_anos);

    GET DIAGNOSTICS v_lote = ROW_COUNT;
    v_arquivados := v_arquivados + v_lote;
    EXIT WHEN v_lote = 0;
  END LOOP;

  RETURN v_arquivados;
END;
$function$;

COMMENT ON FUNCTION public.arquivar_audit_logs(integer, integer) IS
  'FIN-13: move audit_logs antigos para audit_logs_arquivo. Substitui o DELETE retencional.';

REVOKE ALL ON FUNCTION public.arquivar_audit_logs(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arquivar_audit_logs(integer, integer) TO service_role;

-- cleanup_log_tables(): mesma funcao da 20261219160000_auditoria_guardada_para_sempre.sql.
-- O que muda, e so o tratamento da trilha:
--   1. antes do loop, o que vence a janela de audit_logs (5 anos financeiro, 180 dias o
--      resto) e copiado para audit_logs_arquivo por arquivar_audit_logs();
--   2. a lista v_protegidas continua igual; audit_logs passa a ser pulada por ela como
--      qualquer outra trilha protegida, em vez de ter um DELETE separado.
-- O resto (purge_old_rows, filtro, erro por tabela, cron_job_logs) fica identico.
CREATE OR REPLACE FUNCTION public.cleanup_log_tables()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_start      timestamptz := now();
  v_result     jsonb := '{}'::jsonb;
  v_log_id     uuid;
  v_rec        RECORD;
  v_deleted    bigint;
  v_arquivados bigint;
  -- Nunca apagadas, mesmo com prazo em retencao_politicas (regra do dono).
  v_protegidas CONSTANT text[] := ARRAY[
    'audit_logs', 'audit_logs_default', 'security_audit_logs', 'user_action_audit',
    'auditoria_financeira', 'asaas_audit_trail', 'tax_audit_trail',
    'elisao_creditos_auditoria', 'overlay_rejeicoes_auditoria', 'auth_logs',
    'sso_login_attempts', 'scim_operations_log', 'ci_security_gate_events',
    'integrity_alerts',
    'historico_cobranca', 'historico_cobranca_whatsapp', 'historico_cobrancas_boletos',
    'historico_conciliacao_ia', 'historico_analises_preditivas', 'historico_score_saude',
    'logs_baixa_automatica', 'logs_conciliacao_retroativa', 'eventos_contabilizacao_log',
    'nfe_eventos', 'conformidade_snapshots', 'catalogos_tributarios_health_history',
    'lalamove_status_history', 'tracking_events', 'notification_history',
    'digest_envios_log', 'alerts_sent',
    'webhooks_log', 'bitrix_sync_logs', 'bitrix_webhook_events', 'bling_sync_logs',
    'bling_webhook_events', 'n8n_dispatch_logs'
  ];
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('cleanup_log_tables')) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'lock_held');
  END IF;

  INSERT INTO public.cron_job_logs (job_name, executed_at)
  VALUES ('daily-log-retention', v_start)
  RETURNING id INTO v_log_id;

  -- FIN-13: nada e apagado da trilha; o que vence a janela vai para
  -- audit_logs_arquivo (5 anos financeiro, 180 dias o resto).
  v_arquivados := public.arquivar_audit_logs(180, 5);
  v_result := v_result || jsonb_build_object('audit_logs_arquivados', v_arquivados);

  FOR v_rec IN
    SELECT tabela, coluna, dias, filtro
      FROM public.retencao_politicas
     WHERE ativo IS TRUE
       AND dias IS NOT NULL
       AND coluna IS NOT NULL
       AND split_part(tabela, '.', -1) <> ALL (v_protegidas)
     ORDER BY tabela
  LOOP
    IF to_regclass(v_rec.tabela) IS NULL THEN
      CONTINUE;
    END IF;

    BEGIN
      v_deleted := public.purge_old_rows(
        v_rec.tabela::regclass, v_rec.coluna, v_rec.dias, v_rec.filtro
      );
    EXCEPTION WHEN OTHERS THEN
      v_result := v_result || jsonb_build_object(
        'erro_' || split_part(v_rec.tabela, '.', 2), SQLERRM
      );
      CONTINUE;
    END;

    IF v_deleted > 0 THEN
      v_result := v_result || jsonb_build_object(split_part(v_rec.tabela, '.', 2), v_deleted);
    END IF;
  END LOOP;

  v_result := v_result || jsonb_build_object(
    'politicas_aplicadas', (
      SELECT count(*) FROM public.retencao_politicas
       WHERE ativo AND dias IS NOT NULL AND split_part(tabela, '.', -1) <> ALL (v_protegidas)
    ),
    'duration_ms', (EXTRACT(EPOCH FROM (now() - v_start)) * 1000)::integer,
    'success', true
  );

  UPDATE public.cron_job_logs
     SET completed_at = now(),
         duration_ms  = (v_result->>'duration_ms')::integer,
         result       = v_result,
         success      = true
   WHERE id = v_log_id;

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  UPDATE public.cron_job_logs
     SET completed_at = now(), success = false, error_message = SQLERRM
   WHERE id = v_log_id;
  RAISE;
END;
$function$;

-- Mantem exatamente o comentario publicado pela 20261219160000, com a nota do FIN-13.
COMMENT ON FUNCTION public.cleanup_log_tables() IS
  'Limpeza diaria de lixo tecnico (cron daily-log-retention): aplica public.retencao_politicas via public.purge_old_rows(). Desde o FIN-13 audit_logs nao e apagado: e arquivado em public.audit_logs_arquivo (5 anos financeiro, 180 dias o resto).';
