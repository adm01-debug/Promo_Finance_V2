-- 20261205080000_conta_manual_lanca_movimentacao.sql
--
-- Etapa 120 do plano de QA (ACH-RN-07, ACH-INT-04) mais as etapas 116-119
-- (mesma função, corpo vigente em produção como base).
--
-- confirmar_conciliacao_manual era o terceiro gravador de valor_pago/status,
-- com a terceira fórmula: valor do título + ajuste, por UPDATE, sem criar
-- movimentação. O gatilho do valor pago recalcula do zero a partir das
-- movimentações vinculadas — a primeira movimentação apagava o que a
-- conciliação gravou, e o dinheiro conciliado não existia no extrato.
--
-- Agora a RPC lança a movimentação que representa o dinheiro (INSERT) e deixa
-- o gatilho derivar valor_pago/valor_recebido, data e status. Só a sobrecarga
-- de 5 argumentos muda: a de 4 e a de 6 (concat-proxy) fazem PERFORM nela.
-- Assinatura, RETURNS void, LANGUAGE, SECURITY DEFINER, search_path e todas as
-- validações de tenant ficam iguais.
--
-- Ajuste de centavos: a movimentação carrega o valor cheio do título e a
-- diferença vai para contas_pagar/contas_receber.valor_ajuste_conciliacao,
-- somada pelo gatilho. A coluna é nulável de propósito — as travas das etapas
-- 110/112 valem para movimentações, e o NOT NULL de título não pode quebrar
-- inserções de outros caminhos.
--
-- Medido antes (produção): 42 movimentações, nenhuma com conta_pagar_id ou
-- conta_receber_id, 16 transacoes_bancarias, valor_pago nulo nas 20 contas a
-- pagar — nenhuma conciliação já lançada, logo nada duplica.
--
-- Etapas 116-119 em fn_sync_valor_pago_movimentacao:
--   116 soma com sinal (estorno subtrai em vez de somar);
--   117 data real — data_pagamento/data_recebimento recebiam CURRENT_DATE e
--       eram regravadas a cada toque; agora usam a data da movimentação que
--       quitou e o ELSE preserva a data existente;
--   118 estado — o CASE sobrescrevia qualquer status (cancelado voltava a
--       parcial; em_acordo virava pago) e o lado a receber gravava 'pago' em
--       vez de 'recebido';
--   119 disparo — o trigger só reagia a deleted_at e aos vínculos, então
--       corrigir valor/data de uma movimentação congelava o valor pago.
--
-- Reversão: CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(
--   uuid, uuid, uuid, uuid, numeric) com o corpo da versão anterior (UPDATE de
--   valor_pago/status), a versão anterior de fn_sync_valor_pago_movimentacao
--   (20261205071000 ou 20261027120000_transferencias_movimentacao_bilateral)
--   e DROP COLUMN das duas valor_ajuste_conciliacao.

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS valor_ajuste_conciliacao numeric;

ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS valor_ajuste_conciliacao numeric;

COMMENT ON COLUMN public.contas_pagar.valor_ajuste_conciliacao IS
  'Diferença de centavos da conciliação manual (transação - título); somada por fn_sync_valor_pago_movimentacao. Escrita só por confirmar_conciliacao_manual.';

COMMENT ON COLUMN public.contas_receber.valor_ajuste_conciliacao IS
  'Diferença de centavos da conciliação manual (transação - título); somada por fn_sync_valor_pago_movimentacao. Escrita só por confirmar_conciliacao_manual.';

CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(p_transacao_id uuid, p_user_id uuid, p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid, p_ajuste_centavos numeric DEFAULT 0)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'AS $function$

DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_empresa uuid;
  v_conta_bancaria uuid;
  v_data date;
  v_valor_titulo numeric;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, tb.conta_bancaria_id, tb.data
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

  -- Etapa 120: o dinheiro entra no caixa como movimentação vinculada ao
  -- título. fn_sync_valor_pago_movimentacao deriva valor_pago/valor_recebido,
  -- data e status dela (+ valor_ajuste_conciliacao), então não há mais uma
  -- terceira fórmula do valor pago nem data que só a conciliação conhece.
  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.valor INTO v_valor_titulo
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;

    UPDATE public.contas_pagar
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           updated_at = now()
     WHERE id = p_conta_pagar_id;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_pagar_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, 'saida', v_valor_titulo, v_data,
      'Conciliação bancária', p_conta_pagar_id, 'conciliacao', v_uid
    );
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.valor INTO v_valor_titulo
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;

    UPDATE public.contas_receber
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           updated_at = now()
     WHERE id = p_conta_receber_id;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_receber_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, 'entrada', v_valor_titulo, v_data,
      'Conciliação bancária', p_conta_receber_id, 'conciliacao', v_uid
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
$function$;

DROP TRIGGER IF EXISTS trg_sync_valor_pago ON public.movimentacoes;
CREATE TRIGGER trg_sync_valor_pago
  AFTER INSERT OR DELETE OR UPDATE OF deleted_at, conta_pagar_id, conta_receber_id,
    valor, data_movimentacao, tipo
  ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION public.fn_sync_valor_pago_movimentacao();

CREATE INDEX IF NOT EXISTS idx_movimentacoes_conta_pagar_id
  ON public.movimentacoes (conta_pagar_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_movimentacoes_conta_receber_id
  ON public.movimentacoes (conta_receber_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- Gatilho legado de status: update_conta_status() gravava 'atrasado', valor que
-- nao existe em chk_contas_pagar_status / chk_contas_receber_status (que aceitam
-- pendente, pago, vencido, cancelado, parcial e, no contas_receber, em_acordo).
-- Resultado: qualquer INSERT/UPDATE de titulo com data_vencimento no passado
-- estourava o CHECK com constraint violada, e nenhuma rotina chegava a gravar
-- 'vencido' (que e o status lido pelo front). O status correto e 'vencido',
-- o mesmo de marcar_contas_vencidas (20261117010000). So 'pendente' e tocado:
-- 'parcial' continua 'parcial', como naquela rotina.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_conta_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.status = 'pendente' AND NEW.data_vencimento < CURRENT_DATE THEN
    NEW.status := 'vencido';
  END IF;
  RETURN NEW;
END;
$function$;