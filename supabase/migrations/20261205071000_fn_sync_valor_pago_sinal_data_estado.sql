-- fn_sync_valor_pago_movimentacao: o gatilho que recalcula valor_pago/valor_recebido
-- passa a respeitar o sinal da movimentação, a data real do pagamento e o estado do
-- título. CREATE OR REPLACE da mesma assinatura — só as expressões mudam; o loop
-- FOREACH por TG_OP, a validação de tenant e o RETURN COALESCE(NEW, OLD) ficam iguais.
--
-- Medição de 05/12/2026 em produção antes da troca: 42 movimentações (22 saida /
-- 20 entrada), NENHUMA vinculada a conta_pagar/contas_receber e valor_pago nulo em
-- todas as 20 contas_pagar — o corpo novo produz exatamente o mesmo resultado para o
-- dado de hoje. As duas regras abaixo só passam a valer quando o vínculo existir.
--
-- (etapa 116) SOMA COM SINAL. Era SUM(valor), que somava a saída e a entrada do mesmo
-- título: um estorno (entrada contra conta a pagar) AUMENTAVA o valor pago. Agora
-- entrada subtrai no título a pagar e saída subtrai no título a receber. A coerência
-- entre o tipo e o lado do título é garantida pelo CHECK
-- chk_movimentacoes_vinculo_coerente (etapa 115), então o CASE não é a única defesa.
--
-- (etapa 117) DATA REAL DO PAGAMENTO. Era CURRENT_DATE — data do servidor em UTC e
-- regravada a cada toque no gatilho. Efeito: um título quitado em 20/03 aparecia pago
-- no dia em que alguém mexeu na movimentação, e o dia civil virava ~3h antes da
-- meia-noite em BRT. Agora a data só é preenchida quando falta, a partir da data da
-- movimentação que quitou (fallback: dia civil em America/Sao_Paulo, mesma convenção
-- de 20261117010000_marcar_contas_vencidas.sql:48) — e o ELSE preserva a data gravada
-- em vez de zerá-la quando a soma oscila.
--
-- (etapa 118) ESTADOS QUE O GATILHO GOVERNA. O CASE sobrescrevia qualquer status:
-- um título 'cancelado' voltava a 'parcial' só por receber uma movimentação, e um
-- 'em_acordo' (contas_receber, fluxo de parcelamento) era apagado igual. Agora os
-- estados terminais e de exceção são preservados e o recálculo grava 'pago' → 'parcial'
-- → 'vencido' (data_vencimento passada, mesma regra do cron de 20261117010000) →
-- 'pendente'. Quem grava o quê:
--   cancelado      → quem cancela o título (UI/RPC) — o gatilho nunca grava nem desfaz
--   em_acordo      → fluxo de acordos de parcelamento   — idem
--   recebido       → quitação pelo caminho de caixa (equivalente a 'pago' em cr)
--   pago/parcial   → este gatilho, a partir da soma das movimentações
--   vencido        → este gatilho (data_vencimento passada) e o cron marcar_contas_vencidas
--   pendente       → este gatilho, quando a soma zera
-- 'atrasado' (sinônimo de 'vencido' em contas_receber) não é gravado por ninguém; fica
-- para a etapa 124, que normaliza o domínio.

CREATE OR REPLACE FUNCTION public.fn_sync_valor_pago_movimentacao()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

    SELECT COALESCE(SUM(CASE WHEN tipo = 'saida' THEN valor ELSE -valor END), 0) INTO v_total
    FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL;

    SELECT valor INTO v_valor_conta FROM contas_pagar WHERE id = v_id;

    UPDATE contas_pagar SET
      valor_pago = v_total,
      status = CASE
        WHEN status = 'cancelado' THEN status
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        WHEN data_vencimento < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'vencido'
        ELSE 'pendente'
      END,
      data_pagamento = CASE
        WHEN v_total >= v_valor_conta THEN COALESCE(
          data_pagamento,
          (SELECT max(data_movimentacao) FROM movimentacoes WHERE conta_pagar_id = v_id AND deleted_at IS NULL),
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

    SELECT COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN valor ELSE -valor END), 0) INTO v_total
    FROM movimentacoes WHERE conta_receber_id = v_id AND deleted_at IS NULL;

    SELECT valor INTO v_valor_conta FROM contas_receber WHERE id = v_id;

    UPDATE contas_receber SET
      valor_recebido = v_total,
      status = CASE
        WHEN status IN ('cancelado', 'em_acordo') THEN status
        WHEN v_total >= v_valor_conta THEN 'pago'
        WHEN v_total > 0 THEN 'parcial'
        WHEN data_vencimento < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'vencido'
        ELSE 'pendente'
      END,
      data_recebimento = CASE
        WHEN v_total >= v_valor_conta THEN COALESCE(
          data_recebimento,
          (SELECT max(data_movimentacao) FROM movimentacoes WHERE conta_receber_id = v_id AND deleted_at IS NULL),
          (now() AT TIME ZONE 'America/Sao_Paulo')::date
        )
        ELSE data_recebimento
      END
    WHERE id = v_id;
  END LOOP;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- (etapa 119) Uma troca de tipo ou de valor muda a soma, mas o gatilho só disparava
-- em UPDATE OF deleted_at, conta_pagar_id, conta_receber_id: o título ficava
-- congelado no valor antigo quando o usuário corrigia o valor ou o tipo da
-- movimentação. Inclui as colunas que entram na conta. A lista de colunas é
-- intencional — um gatilho em qualquer UPDATE dispararia também nos UPDATE de
-- auditoria/updated_at.
DROP TRIGGER IF EXISTS trg_sync_valor_pago ON public.movimentacoes;
CREATE TRIGGER trg_sync_valor_pago
  AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id, valor, data_movimentacao, tipo
  ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION fn_sync_valor_pago_movimentacao();
