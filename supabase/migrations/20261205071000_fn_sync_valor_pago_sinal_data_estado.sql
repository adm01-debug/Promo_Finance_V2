-- 20261205071000_fn_sync_valor_pago_sinal_data_estado.sql
--
-- Etapas 116-119 do plano de QA, todas em fn_sync_valor_pago_movimentacao —
-- o gatilho que mantém valor_pago/valor_recebido, data_pagamento/
-- data_recebimento e status do título em sincronia com as movimentações
-- vinculadas. CREATE OR REPLACE da MESMA assinatura, gerado a partir do corpo
-- vigente em produção: o loop FOREACH por TG_OP, a validação de tenant e o
-- RETURN COALESCE (que evita o título morto no DELETE) ficam como estão.
--
-- Medido em produção antes da troca: 42 movimentações, NENHUMA com
-- conta_pagar_id ou conta_receber_id, 16 transacoes_bancarias e valor_pago
-- nulo nas 20 contas a pagar. O corpo novo produz o mesmo resultado para o
-- dado de hoje; a correção é preventiva, para o primeiro vínculo.
--
-- Defeitos e correções:
--   116 soma com sinal — SUM(valor) somava entrada e saída contra o mesmo
--       título; agora o tipo coerente soma e o invertido (estorno) subtrai;
--   117 data real — data_pagamento/data_recebimento recebiam CURRENT_DATE e
--       eram regravadas a cada toque, reescrevendo a data do pagamento;
--       agora usam a data da movimentação que quitou (fallback no dia civil
--       de America/Sao_Paulo) e o ELSE preserva a data já gravada;
--   118 estado — o CASE sobrescrevia qualquer status: um título cancelado
--       voltava a 'parcial'/'pago' e um 'em_acordo' virava 'pago'. Agora os
--       estados que o gatilho não governa são preservados e o lado a receber
--       grava 'recebido' (antes gravava 'pago', criando sinônimo);
--   119 disparo — o trigger só disparava em deleted_at e nos vínculos, então
--       corrigir o valor de uma movimentação deixava o valor pago congelado.
--
-- Reversão: CREATE OR REPLACE FUNCTION public.fn_sync_valor_pago_movimentacao()
-- com o corpo de 20261027120000_transferencias_movimentacao_bilateral.sql
-- (linhas 498-588) e CREATE TRIGGER ... UPDATE OF deleted_at, conta_pagar_id,
-- conta_receber_id como antes.

CREATE OR REPLACE FUNCTION public.fn_sync_valor_pago_movimentacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$AS $function$
DECLARE
  v_total NUMERIC;
  v_valor_conta NUMERIC;
  v_cp_pairs UUID[][];
  v_cr_pairs UUID[][];
  v_pair UUID[];
  v_id UUID;
  v_emp UUID;
BEGIN
  -- Tenant: conta_pagar_id/conta_receber_id podem apontar para título de
  -- outra empresa e o UPDATE SECURITY DEFINER ignoraria a RLS — valida a
  -- empresa do vínculo antes de tocar no título (mesma regra da seção 3).
  -- NEW é indefinido em DELETE e OLD em INSERT — qualquer referência
  -- cruzada aborta o gatilho, então tudo é resolvido por TG_OP. Cada vínculo
  -- carrega a empresa do seu lado: num UPDATE que transfere a movimentação
  -- entre empresas junto com o título, o vínculo antigo valida contra
  -- OLD.empresa_id e o novo contra NEW.empresa_id.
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

  -- Atualizar valor_pago em contas_pagar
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

  -- Atualizar valor_recebido em contas_receber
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
        WHEN v_total >= v_valor_conta THEN 'recebido'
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
$function$

-- 119: o gatilho precisa reagir a valor, data e tipo — sem isso, corrigir
-- esses campos deixa o valor pago, a data e o status do título congelados.
DROP TRIGGER IF EXISTS trg_sync_valor_pago ON public.movimentacoes;
CREATE TRIGGER trg_sync_valor_pago
  AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id,
    valor, data_movimentacao, tipo
  ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION public.fn_sync_valor_pago_movimentacao();
