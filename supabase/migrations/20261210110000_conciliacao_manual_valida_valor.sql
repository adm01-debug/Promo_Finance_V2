-- 098 / ACH-RN-02: a conciliação manual precisa conferir o valor bancário com
-- o que ainda está aberto no título.
--
-- Antes, `confirmar_conciliacao_manual` marcava a transação como confirmada e
-- lançava uma movimentação pelo VALOR NOMINAL do título, ignorando quanto a
-- transação realmente movimentou. O diálogo do front bloqueia a diferença
-- visível, mas o diálogo só conhece o valor cheio do título: um título de 1.000
-- já baixado em 700 (saldo 300) casava com uma transação de "1.000" e subia
-- para 1.700 — pagamento a mais criado por conciliação.
--
-- Agora:
--   * a diferença tolerada é 1 centavo (mesma TOLERANCIA_CENTAVOS do front);
--   * o valor gravado é o valor da transação, e o saldo em aberto do título é
--     recalculado a partir das movimentações de conciliação vivas (inclui o
--     estorno do desfazer, que soft-deleta a movimentação);
--   * quando o título tem `valor_ajuste_conciliacao` diferente de zero (título
--     quitado pelo nominal antes desta correção), a diferença é aceita como
--     compensação já registrada.

CREATE OR REPLACE FUNCTION public.saldo_aberto_titulo(
  p_conta_pagar_id uuid DEFAULT NULL,
  p_conta_receber_id uuid DEFAULT NULL
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT CASE
    WHEN p_conta_pagar_id IS NOT NULL THEN
      COALESCE((SELECT cp.valor FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id), 0)
      - COALESCE((
          SELECT sum(m.valor) FROM public.movimentacoes m
           WHERE m.conta_pagar_id = p_conta_pagar_id
             AND m.deleted_at IS NULL
        ), 0)
    WHEN p_conta_receber_id IS NOT NULL THEN
      COALESCE((SELECT cr.valor FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id), 0)
      - COALESCE((
          SELECT sum(m.valor) FROM public.movimentacoes m
           WHERE m.conta_receber_id = p_conta_receber_id
             AND m.deleted_at IS NULL
        ), 0)
    ELSE 0
  END;
$function$;

COMMENT ON FUNCTION public.saldo_aberto_titulo(uuid, uuid) IS
  'Saldo em aberto de um título (nominal menos movimentações vivas). Usado pela conciliação manual (etapa 098).';

CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(
  p_transacao_id uuid,
  p_user_id uuid,
  p_conta_pagar_id uuid DEFAULT NULL,
  p_conta_receber_id uuid DEFAULT NULL,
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
  v_conta_bancaria uuid;
  v_data date;
  v_valor_transacao numeric;
  v_valor_titulo numeric;
  v_saldo_aberto numeric;
  v_ja_compensado numeric;
  v_diferenca numeric;
  v_tipo_mov text;
  c_tolerancia CONSTANT numeric := 0.01;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, cb.id, tb.data, abs(coalesce(tb.valor, 0))
    INTO v_empresa, v_conta_bancaria, v_data, v_valor_transacao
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

  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.valor,
           coalesce(cp.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;
  ELSIF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.valor,
           coalesce(cr.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;
  ELSE
    v_valor_titulo := v_valor_transacao;
  END IF;

  IF (p_conta_pagar_id IS NOT NULL OR p_conta_receber_id IS NOT NULL) THEN
    v_saldo_aberto := public.saldo_aberto_titulo(p_conta_pagar_id, p_conta_receber_id);

    IF v_saldo_aberto <= c_tolerancia THEN
      RAISE EXCEPTION 'conciliacao_titulo_sem_saldo' USING ERRCODE = 'P0001';
    END IF;

    v_diferenca := abs(v_valor_transacao - v_saldo_aberto);

    -- Aceita: diferença dentro de 1 centavo; ou diferença já registrada como
    -- compensação no título; ou ajuste explícito coerente com a diferença.
    IF v_diferenca > c_tolerancia
       AND abs(v_diferenca - abs(v_ja_compensado)) > c_tolerancia
       AND abs(v_diferenca - abs(coalesce(p_ajuste_centavos, 0))) > c_tolerancia THEN
      RAISE EXCEPTION
        'conciliacao_valor_divergente: transacao=% saldo_aberto=% diferenca=%',
        v_valor_transacao, v_saldo_aberto, v_diferenca
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.transacoes_bancarias
     SET status = 'confirmado',
         conciliada = true,
         data_confirmacao = now(),
         confirmado_por = v_uid
   WHERE id = p_transacao_id;

  -- O dinheiro entra no caixa como movimentacao vinculada ao titulo, pelo valor
  -- QUE A TRANSACAO MOVIMENTOU; fn_sync_valor_pago_movimentacao deriva
  -- valor_pago/valor_recebido, data e status (parcial x pago/recebido) somando
  -- o que ja foi pago antes.
  IF p_conta_pagar_id IS NOT NULL THEN
    UPDATE public.contas_pagar
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_pagar_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_pagar_id = p_conta_pagar_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'entrada'
      ELSE 'saida'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_pagar_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_pagar_id, 'conciliacao', v_uid
    );

    -- O estorno só existe para fechar titulo baixado a mais: ele zera o saldo
    -- em aberto, então o titulo vira "pendente" e nunca "parcial".
    IF v_tipo_mov = 'entrada'
       AND public.saldo_aberto_titulo(p_conta_pagar_id, NULL) <= c_tolerancia THEN
      UPDATE public.contas_pagar
         SET status = 'pendente', data_pagamento = NULL
       WHERE id = p_conta_pagar_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_receber_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_receber_id = p_conta_receber_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'saida'
      ELSE 'entrada'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_receber_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_receber_id, 'conciliacao', v_uid
    );

    IF v_tipo_mov = 'saida'
       AND public.saldo_aberto_titulo(NULL, p_conta_receber_id) <= c_tolerancia THEN
      UPDATE public.contas_receber
         SET status = 'pendente', data_recebimento = NULL
       WHERE id = p_conta_receber_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;
END
$function$;

COMMENT ON FUNCTION public.confirmar_conciliacao_manual(uuid, uuid, uuid, uuid, numeric) IS
  'Conciliação manual: valida o valor da transação contra o saldo em aberto do título (tolerância de 1 centavo) e grava a movimentação pelo valor da transação (etapa 098 / ACH-RN-02).';