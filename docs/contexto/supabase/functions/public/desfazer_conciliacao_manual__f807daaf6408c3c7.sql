CREATE OR REPLACE FUNCTION public.desfazer_conciliacao_manual(p_transacao_id uuid, p_user_id uuid)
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

  -- O que o Asaas confirmou fica no caixa: só a ligação com o extrato se desfaz.
  UPDATE public.movimentacoes SET transacao_bancaria_id = NULL WHERE transacao_bancaria_id = p_transacao_id;
  UPDATE public.movimentacoes m SET origem = CASE WHEN m.ref_origem LIKE 'pix:%' THEN 'pix' ELSE 'asaas' END
   WHERE m.deleted_at IS NULL AND m.origem = 'conciliacao' AND (m.ref_origem LIKE 'pix:%' OR m.ref_origem LIKE 'cobranca%')
     AND (m.conta_pagar_id IN (SELECT cp.id FROM public.contas_pagar cp WHERE cp.transacao_conciliada_id = p_transacao_id)
          OR m.conta_receber_id IN (SELECT cr.id FROM public.contas_receber cr WHERE cr.transacao_conciliada_id = p_transacao_id));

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
$function$
