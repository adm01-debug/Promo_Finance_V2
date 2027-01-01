-- O histórico financeiro volta a ser gravado.
--
-- `auditoria_financeira` alimenta o histórico do centro de custo, a aba de histórico
-- da conta a receber, a auditoria de lançamentos contábeis, a trilha financeira e o
-- pacote de evidências. Em produção ela tem 0 linhas: a função e os gatilhos que a
-- preenchem só existem no repositório (OR-04 da auditoria de 12/10/2026).
--
-- O que muda em relação à função antiga:
--   * grava `empresa_id`; sem ela a política de leitura esconde a linha de todos;
--   * não grava quando só `updated_at` mudou;
--   * erro ao gravar o histórico vira aviso no log e não desfaz o pagamento.
--
-- No fim, copia de `audit_logs` o que já aconteceu nessas tabelas.
--
-- Volta: supabase/volta/20270101130000_historico_financeiro_volta_a_gravar.volta.sql
CREATE OR REPLACE FUNCTION public.fn_auditoria_financeira()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_old jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  v_new jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
BEGIN
  IF TG_OP = 'UPDATE' AND v_old - 'updated_at' = v_new - 'updated_at' THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.auditoria_financeira
    (tabela, operacao, registro_id, empresa_id, dados_antigos, dados_novos, user_id)
  VALUES
    (TG_TABLE_NAME, TG_OP, (COALESCE(v_new, v_old) ->> 'id')::uuid,
     (COALESCE(v_new, v_old) ->> 'empresa_id')::uuid, v_old, v_new, auth.uid());
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'fn_auditoria_financeira falhou em % (%): % / %', TG_TABLE_NAME, TG_OP, SQLSTATE, SQLERRM;
  RETURN NULL;
END
$function$;

REVOKE ALL ON FUNCTION public.fn_auditoria_financeira() FROM PUBLIC, anon, authenticated;

DO $gatilhos$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['contas_pagar', 'contas_receber', 'contas_bancarias', 'movimentacoes',
                           'transferencias', 'centros_custo', 'lancamentos_contabeis', 'partidas_contabeis'] LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I '
                   'FOR EACH ROW EXECUTE FUNCTION public.fn_auditoria_financeira()', 'trg_auditoria_' || t, t);
  END LOOP;
END
$gatilhos$;

-- O replay do repositório tinha um segundo gatilho da mesma função nesta tabela; em
-- produção ele não existe. Os dois juntos gravariam cada mudança duas vezes.
DROP TRIGGER IF EXISTS trg_audit_partidas_contabeis ON public.partidas_contabeis;

CREATE INDEX IF NOT EXISTS idx_auditoria_financeira_registro
  ON public.auditoria_financeira (tabela, registro_id, created_at DESC);

INSERT INTO public.auditoria_financeira
  (tabela, operacao, registro_id, empresa_id, dados_antigos, dados_novos, user_id, created_at)
SELECT a.table_name, a.action, a.record_id::uuid, e.id, a.old_data, a.new_data, a.user_id, a.created_at
  FROM public.audit_logs a
  JOIN public.empresas e ON e.id::text = COALESCE(a.new_data, a.old_data) ->> 'empresa_id'
 WHERE a.table_name IN ('contas_pagar', 'contas_receber', 'contas_bancarias', 'lancamentos_contabeis')
   AND a.action IN ('INSERT', 'UPDATE', 'DELETE')
   AND a.record_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.auditoria_financeira f
                    WHERE f.tabela = a.table_name AND f.registro_id = a.record_id::uuid
                      AND f.operacao = a.action AND f.created_at = a.created_at);
