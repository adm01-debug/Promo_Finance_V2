-- CO-02 / D1-CO-02: desfazer a conciliacao reabria so a conta a receber.
--
-- Corpo vigente de desfazer_conciliacao_manual(uuid, uuid) (20260831153000):
--   UPDATE transacoes_bancarias ... WHERE id = p_transacao_id;
--   UPDATE contas_receber SET transacao_conciliada_id = NULL, status = ... WHERE
--     transacao_conciliada_id = p_transacao_id;
-- Nenhuma linha toca contas_pagar (prosrc ILIKE '%contas_pagar%' = false).
-- Como a etapa 120/CO-03 passou a lancar a movimentacao de caixa na
-- conciliacao, desfazer sem apagar a movimentacao deixava o titulo pago para
-- sempre: o dinheiro saia do extrato, a transacao voltava a 'pendente' e a
-- conta a pagar continuava 'pago' com a movimentacao vinculada orfa.
--
-- O que muda:
--   1. Reabre contas_pagar conciliado com a transacao (mesmo tratamento que ja
--      existia para contas_receber).
--   2. Apaga (soft delete) a movimentacao origem='conciliacao' vinculada ao
--      titulo e a esta transacao bancaria: e o lancamento que a confirmacao
--      criou. fn_sync_valor_pago_movimentacao recalcula valor_pago e status;
--      se sobrar pagamento anterior o titulo fica 'parcial'.
--   3. Zera valor_ajuste_conciliacao dos dois lados (ajuste era da conciliacao
--      desfeita; mante-lo somaria dinheiro inexistente).
-- Assinatura, RETURNS void, LANGUAGE, SECURITY DEFINER, search_path e as
-- validacoes de tenant ficam identicas. A sobrecarga de 1 argumento so faz
-- PERFORM nesta.
--
-- Reversao: reaplicar o corpo de 20260831153000_corrigir_12_erros_lint_funcoes.sql.

CREATE OR REPLACE FUNCTION public.desfazer_conciliacao_manual(
  p_transacao_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_empresa uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id
    INTO v_empresa
  FROM public.transacoes_bancarias tb
  JOIN public.contas_bancarias cb ON cb.id = tb.conta_bancaria_id
  WHERE tb.id = p_transacao_id;

  IF v_empresa IS NULL THEN
    RAISE EXCEPTION 'transacao_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_empresas ue
    WHERE ue.user_id = v_uid
      AND ue.empresa_id = v_empresa
      AND ue.ativo IS TRUE
  ) THEN
    RAISE EXCEPTION 'forbidden_empresa_access' USING ERRCODE = '42501';
  END IF;

  -- O lancamento que a confirmacao criou sai do caixa antes de reabrir o
  -- titulo, para o trigger de sincronia recalcular com o que restou.
  UPDATE public.movimentacoes
     SET deleted_at = now()
   WHERE deleted_at IS NULL
     AND origem = 'conciliacao'
     AND (conta_pagar_id IN (
            SELECT cp.id FROM public.contas_pagar cp
             WHERE cp.transacao_conciliada_id = p_transacao_id
          )
          OR conta_receber_id IN (
            SELECT cr.id FROM public.contas_receber cr
             WHERE cr.transacao_conciliada_id = p_transacao_id
          ));

  UPDATE public.transacoes_bancarias
     SET status = 'pendente',
         conciliada = false,
         data_confirmacao = NULL,
         confirmado_por = NULL
   WHERE id = p_transacao_id;

  UPDATE public.contas_pagar
     SET transacao_conciliada_id = NULL,
         valor_ajuste_conciliacao = NULL,
         updated_at = now()
   WHERE transacao_conciliada_id = p_transacao_id;

  UPDATE public.contas_receber
     SET transacao_conciliada_id = NULL,
         valor_ajuste_conciliacao = NULL,
         updated_at = now()
   WHERE transacao_conciliada_id = p_transacao_id;
END
$function$;

COMMENT ON FUNCTION public.desfazer_conciliacao_manual(uuid, uuid) IS
  'Desfaz a conciliacao da transacao bancaria: reabre contas_pagar e '
  'contas_receber vinculadas, remove a movimentacao origem=conciliacao e zera '
  'o ajuste (CO-02).';