-- ============================================================================
-- confirmar_conciliacao_manual valida o valor da transação contra o saldo do
-- título e passa a fazer baixa parcial (ACH-RN-02, etapa 098)
-- ----------------------------------------------------------------------------
-- Por quê: a RPC quitava pelo valor nominal sem olhar a transação — `UPDATE
-- contas_receber SET status = 'recebido', valor_recebido = valor +
-- p_ajuste_centavos` — e não havia caminho de baixa parcial, embora 'parcial'
-- seja status válido nas duas tabelas. A tela agora bloqueia valor divergente
-- (etapa 097), mas a RPC é o único ponto que pode ser chamado pela edge
-- conciliacao-proxy com service_role, e a tela não é barreira.
--
-- O que muda SÓ no overload de 5 argumentos (o de 4 e o de 6 delegam e ficam
-- iguais):
--   * lê o valor da transação e o saldo em aberto do título;
--   * diferença dentro de TOLERANCIA_CENTAVOS (0.5) → quita como antes;
--   * transação MENOR que o saldo → baixa PARCIAL: valor_recebido/valor_pago =
--     já recebido + |valor da transação|, status 'parcial', sem gravar data de
--     recebimento/pagamento (o título continua aberto e a régua o cobra pelo
--     saldo restante);
--   * transação MAIOR que o saldo → exceção 'transacao_acima_do_saldo': receber
--     mais do que o título deve é erro de operação, não baixa.
-- O vínculo transacao_conciliada_id só é gravado quando o título é quitado.
--
-- As guardas de tenant (not_authenticated, transacao_not_found,
-- forbidden_empresa_access, forbidden_conta_pagar, forbidden_conta_receber) e o
-- UPDATE de transacoes_bancarias (status 'confirmado', conciliada,
-- data_confirmacao, confirmado_por) estão copiados inalterados do corpo em
-- produção de 2026-12-04.
--
-- Rollback: CREATE OR REPLACE com o corpo anterior, transcrito no bloco
-- "Corpo anterior" abaixo (saída de pg_get_functiondef em 2026-12-04).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(
  p_transacao_id uuid,
  p_user_id uuid,
  p_conta_pagar_id uuid DEFAULT NULL::uuid,
  p_conta_receber_id uuid DEFAULT NULL::uuid,
  p_ajuste_centavos numeric DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_empresa uuid;
  v_valor_tx numeric;
  v_abs_tx numeric;
  v_saldo numeric;
  v_aberto boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, tb.valor
    INTO v_empresa, v_valor_tx
  FROM public.transacoes_bancarias tb
  JOIN public.contas_bancarias cb ON cb.id = tb.conta_bancaria_id
  WHERE tb.id = p_transacao_id;

  IF v_empresa IS NULL OR v_valor_tx IS NULL THEN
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

  IF p_conta_pagar_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.contas_pagar cp
    WHERE cp.id = p_conta_pagar_id
      AND cp.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_pagar' USING ERRCODE = '42501';
  END IF;

  IF p_conta_receber_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.contas_receber cr
    WHERE cr.id = p_conta_receber_id
      AND cr.empresa_id = v_empresa
  ) THEN
    RAISE EXCEPTION 'forbidden_conta_receber' USING ERRCODE = '42501';
  END IF;

  v_abs_tx := abs(v_valor_tx);

  -- Saldo em aberto do título (o que ainda falta receber/pagar).
  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT greatest(cp.valor - coalesce(cp.valor_pago, 0), 0)
      INTO v_saldo
    FROM public.contas_pagar cp
    WHERE cp.id = p_conta_pagar_id;
  END IF;
  IF p_conta_receber_id IS NOT NULL THEN
    SELECT greatest(cr.valor - coalesce(cr.valor_recebido, 0), 0)
      INTO v_saldo
    FROM public.contas_receber cr
    WHERE cr.id = p_conta_receber_id;
  END IF;
  v_saldo := coalesce(v_saldo, v_abs_tx);

  IF v_abs_tx - v_saldo > 0.5 THEN
    RAISE EXCEPTION 'transacao_acima_do_saldo' USING ERRCODE = '22023';
  END IF;

  v_aberto := v_saldo - v_abs_tx > 0.5;

  UPDATE public.transacoes_bancarias
     SET status = 'confirmado',
         conciliada = true,
         data_confirmacao = now(),
         confirmado_por = v_uid
   WHERE id = p_transacao_id;

  IF p_conta_pagar_id IS NOT NULL THEN
    IF v_aberto THEN
      UPDATE public.contas_pagar
         SET status = 'parcial',
             valor_pago = coalesce(valor_pago, 0) + v_abs_tx,
             updated_at = now()
       WHERE id = p_conta_pagar_id;
    ELSE
      UPDATE public.contas_pagar
         SET status = 'pago',
             data_pagamento = coalesce(
               data_pagamento,
               (SELECT data FROM public.transacoes_bancarias WHERE id = p_transacao_id)
             ),
             valor_pago = valor + p_ajuste_centavos,
             updated_at = now()
       WHERE id = p_conta_pagar_id;
    END IF;
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    IF v_aberto THEN
      UPDATE public.contas_receber
         SET status = 'parcial',
             valor_recebido = coalesce(valor_recebido, 0) + v_abs_tx,
             updated_at = now()
       WHERE id = p_conta_receber_id;
    ELSE
      UPDATE public.contas_receber
         SET status = 'recebido',
             data_recebimento = coalesce(
               data_recebimento,
               (SELECT data FROM public.transacoes_bancarias WHERE id = p_transacao_id)
             ),
             valor_recebido = valor + p_ajuste_centavos,
             transacao_conciliada_id = p_transacao_id,
             updated_at = now()
       WHERE id = p_conta_receber_id;
    END IF;
  END IF;
END
$function$;

COMMENT ON FUNCTION public.confirmar_conciliacao_manual(uuid, uuid, uuid, uuid, numeric) IS
  'Confirma a conciliação com baixa total, parcial (transação menor que o saldo) '
  'ou recusa (transação maior que o saldo) — ACH-RN-02, etapa 098.';

-- ----------------------------------------------------------------------------
-- Corpo anterior (pg_get_functiondef, 2026-12-04) — rollback:
-- ----------------------------------------------------------------------------
-- (ver corpo integral em supabase/migrations/20261201090000 ou anterior) CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(p_transacao_id uuid, p_user_id uuid, p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid, p_ajuste_centavos numeric DEFAULT 0)
--  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_catalog'
-- AS $function$
-- BEGIN ... (mesmas guardas de tenant, UPDATE de transacoes_bancarias igual)
--   IF p_conta_pagar_id IS NOT NULL THEN
--     UPDATE public.contas_pagar SET status = 'pago', data_pagamento = coalesce(...),
--            valor_pago = valor + p_ajuste_centavos, updated_at = now()
--      WHERE id = p_conta_pagar_id;
--   END IF;
--   IF p_conta_receber_id IS NOT NULL THEN
--     UPDATE public.contas_receber SET status = 'recebido', data_recebimento = coalesce(...),
--            valor_recebido = valor + p_ajuste_centavos,
--            transacao_conciliada_id = p_transacao_id, updated_at = now()
--      WHERE id = p_conta_receber_id;
--   END IF;
-- END $function$;