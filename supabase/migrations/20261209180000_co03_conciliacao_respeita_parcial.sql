-- CO-03 / D1-CO-03: conciliacao manual apagava pagamento parcial.
--
-- Duas violacoes de ordem cronologica anulavam a etapa 120
-- (20261205080000_conta_manual_lanca_movimentacao):
--
--   1. 20261206100000 (etapa 124) reescreveu confirmar_conciliacao_manual com
--      o corpo ANTERIOR (UPDATE status='pago', valor_pago = valor + ajuste),
--      desfazendo a movimentacao de caixa.
--   2. 20261206130000 (etapa 128) reescreveu de novo o mesmo corpo.
--
-- Resultado no replay (corpo vigente antes desta migration): a RPC nao
-- insere movimentacao nenhuma e força valor_pago/valor_recebido = valor +
-- ajuste, apagando qualquer parcial anterior. Medido: 4 ocorrencias de
-- "UPDATE public.contas_pagar" e 0 de "INSERT INTO public.movimentacoes" em
-- prosrc; a etapa 128 so acrescentou transacao_conciliada_id no lado pagar.
--
-- fn_sync_valor_pago_movimentacao tambem gravava status 'recebido' em
-- contas_receber, que o CHECK da etapa 124 nao aceita: a movimentacao
-- vinculada abortava com 23514 e a conciliacao inteira quebrava. O CASE passa
-- a usar 'pago' (grafia canonica).
--
-- Esta migration restaura a etapa 120, preservando o que a etapa 128 trouxe:
--   - ramo contas_pagar grava transacao_conciliada_id;
--   - ramo contas_receber grava transacao_conciliada_id;
--   - nenhum update de status/valor: quem deriva valor, data e status
--     (parcial x pago) e fn_sync_valor_pago_movimentacao, somando o que ja
--     havia pago.
-- Adicional: se ja existe movimentacao 'conciliacao' vinculada ao titulo, o
-- lado do dinheiro nao pode entrar duas vezes — o tipo inverte (estorno) e
-- fn_sync soma com sinal (etapa 116).
--
-- Assinatura, defaults, RETURNS void, LANGUAGE, SECURITY DEFINER, search_path
-- e as cinco validacoes de tenant ficam identicas. As sobrecargas de 4 e de
-- 6 argumentos nao mudam (a de 4 faz PERFORM nesta).
--
-- Reversao: reaplicar o corpo de 20261206130000 para
-- confirmar_conciliacao_manual e o de 20261205071000 para
-- fn_sync_valor_pago_movimentacao.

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
  v_conta_bancaria uuid;
  v_data date;
  v_valor_titulo numeric;
  v_tipo_mov text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, cb.id, tb.data
    INTO v_empresa, v_conta_bancaria, v_data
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

  UPDATE public.transacoes_bancarias
     SET status = 'confirmado',
         conciliada = true,
         data_confirmacao = now(),
         confirmado_por = v_uid
   WHERE id = p_transacao_id;

  -- O dinheiro entra no caixa como movimentacao vinculada ao titulo;
  -- fn_sync_valor_pago_movimentacao deriva valor_pago/valor_recebido, data e
  -- status (parcial x pago/recebido) somando o que ja foi pago antes.
  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.valor INTO v_valor_titulo
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;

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
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_titulo, v_data,
      'Conciliacao bancaria', p_conta_pagar_id, 'conciliacao', v_uid
    );
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.valor INTO v_valor_titulo
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;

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
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_titulo, v_data,
      'Conciliacao bancaria', p_conta_receber_id, 'conciliacao', v_uid
    );
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.fn_sync_valor_pago_movimentacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total NUMERIC;
  v_valor_conta NUMERIC;
  v_cp_pairs UUID[][];
  v_cr_pairs UUID[][];
  v_pair UUID[];
  v_id UUID;
  v_emp UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_cp_pairs := ARRAY[[OLD.conta_pagar_id, OLD.empresa_id]];
    v_cr_pairs := ARRAY[[OLD.conta_receber_id, OLD.empresa_id]];
  ELSIF TG_OP = 'UPDATE' THEN
    v_cp_pairs := ARRAY[[OLD.conta_pagar_id, OLD.empresa_id], [NEW.conta_pagar_id, NEW.empresa_id]];
    v_cr_pairs := ARRAY[[OLD.conta_receber_id, OLD.empresa_id], [NEW.conta_receber_id, NEW.empresa_id]];
  ELSE
    v_cp_pairs := ARRAY[[NEW.conta_pagar_id, NEW.empresa_id]];
    v_cr_pairs := ARRAY[[NEW.conta_receber_id, NEW.empresa_id]];
  END IF;

  FOREACH v_pair SLICE 1 IN ARRAY v_cp_pairs LOOP
    v_id := v_pair[1];
    v_emp := v_pair[2];
    CONTINUE WHEN v_id IS NULL;
    IF NOT EXISTS (
      SELECT 1 FROM contas_pagar WHERE id = v_id AND empresa_id = v_emp
    ) THEN
      RAISE EXCEPTION 'movimentacao vinculada a conta_pagar de outra empresa (%)', v_emp;
    END IF;

    SELECT COALESCE(SUM(CASE WHEN tipo = 'saida' THEN valor ELSE -valor END), 0)
      + COALESCE((SELECT valor_ajuste_conciliacao FROM contas_pagar WHERE id = v_id), 0)
      INTO v_total
    FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;

    SELECT valor INTO v_valor_conta FROM contas_pagar WHERE id = v_id;

    UPDATE contas_pagar SET
      valor_pago = v_total,
      status = CASE
        WHEN status = 'cancelado' THEN 'cancelado'
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        ELSE 'pendente'
      END,
      data_pagamento = CASE
        WHEN v_total >= v_valor_conta THEN
          COALESCE(
            (SELECT max(data_movimentacao) FROM movimentacoes
              WHERE conta_pagar_id = v_id AND deleted_at IS NULL AND tipo = 'saida'),
            (now() AT TIME ZONE 'America/Sao_Paulo')::date
          )
        ELSE data_pagamento
      END
    WHERE id = v_id;
  END LOOP;

  FOREACH v_pair SLICE 1 IN ARRAY v_cr_pairs LOOP
    v_id := v_pair[1];
    v_emp := v_pair[2];
    CONTINUE WHEN v_id IS NULL;
    IF NOT EXISTS (
      SELECT 1 FROM contas_receber WHERE id = v_id AND empresa_id = v_emp
    ) THEN
      RAISE EXCEPTION 'movimentacao vinculada a conta_receber de outra empresa (%)', v_emp;
    END IF;

    SELECT COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN valor ELSE -valor END), 0)
      + COALESCE((SELECT valor_ajuste_conciliacao FROM contas_receber WHERE id = v_id), 0)
      INTO v_total
    FROM movimentacoes WHERE conta_receber_id = v_id AND deleted_at IS NULL;

    SELECT valor INTO v_valor_conta FROM contas_receber WHERE id = v_id;

    UPDATE contas_receber SET
      valor_recebido = v_total,
      status = CASE
        WHEN status = 'cancelado' THEN 'cancelado'
        WHEN status = 'em_acordo' THEN 'em_acordo'
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        ELSE 'pendente'
      END,
      data_recebimento = CASE
        WHEN v_total >= v_valor_conta THEN
          COALESCE(
            (SELECT max(data_movimentacao) FROM movimentacoes
              WHERE conta_receber_id = v_id AND deleted_at IS NULL AND tipo = 'entrada'),
            (now() AT TIME ZONE 'America/Sao_Paulo')::date
          )
        ELSE data_recebimento
      END
    WHERE id = v_id;
  END LOOP;

  RETURN COALESCE(NEW, OLD);
END;
$function$;
