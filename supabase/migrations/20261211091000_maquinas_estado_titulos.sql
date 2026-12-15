-- Etapas 100 e 101 (ACH-RN-03) -- maquina de estados de contas_pagar e
-- contas_receber.
--
-- O buraco: o status era um campo livre dentro do conjunto aceito pelo CHECK.
-- Nenhuma camada do banco conhecia o par (origem, destino), e as duas tabelas
-- sao gravaveis direto por PostgREST com o JWT de admin/financeiro. Efeito ja
-- medido em producao: 3 titulos de contas_pagar em 'cancelado' com
-- data_pagamento preenchida e 2 de contas_receber em 'cancelado' com
-- data_recebimento -- titulos cancelados carregando data de pagamento. A acao
-- em massa (useContasPagarLogic.handleBulkCancel e
-- useContasReceberLogic.handleBulkCancel) gravava o status cru, sem olhar o
-- atual, entao um 'pago' podia ser cancelado sem estorno e um 'cancelado' podia
-- ser reaberto.
--
-- Por que gatilho e nao policy (o atalho tentador): as policies PERMISSIVE
-- somam em OR e a mais frouxa manda; contas_pagar_tenant_rw e
-- contas_receber_tenant_rw sao ALL para o tenant. Acrescentar policy so
-- afrouxa, e apertar exigiria DROPAR a frouxa -- levando junto a escrita
-- legitima do tenant. Validar so nos hooks nao fecha nada: o UPDATE direto pela
-- API REST continua passando. E o mesmo raciocinio do cabecalho de
-- 20261129061500 (alcada de aprovacao).
--
-- A matriz nao foi chutada: foi derivada de TODOS os caminhos de escrita atuais
-- do banco e da UI, e cada transicao abaixo existe porque um escritor real a
-- produz:
--   fn_sync_valor_pago_movimentacao (20261209210000) grava, por conta:
--     pagar:   cancelado->cancelado, *->pago, *->parcial, vencido->vencido,
--              parcial->pendente/pago
--             (a movimentacao vinculada volta a zero => parcial->pendente)
--     receber: *->pago, *->parcial, em_acordo->em_acordo, vencido->vencido
--   fn_sync_valor_recebido_movimentacao (20261205080000) grava 'recebido'
--     (vocabulario legado ainda aceito pelo CHECK) e parcial->pendente.
--   confirmar_conciliacao_manual (20261206130000 / 20261209180000) grava
--     'pago' e 'parcial' nos dois lados.
--   criar_acordo_parcelamento (20261204300000) grava receber->em_acordo.
--   desfazer_conta_pagar (20261209190000) grava ->pendente (estorno).
--   a regua de cobranca grava 'vencido'/'atrasado'; a rotina de vencimento
--     grava 'vencido'; a UI e as acoes em massa gravam 'cancelado'.
--   alcada de aprovacao / solicitacao de pagamento nao muda status de titulo
--     (o status de aprovado/solicitado vive em private.contas_pagar_alcada_aprovacao).
--
-- 'cancelado' e terminal nos dois lados. Reverter um cancelamento e uma
-- decisao de negocio que ainda nao existe como fluxo; quando existir, ela
-- chega como RPC com estorno e abre a transicao explicitamente.
--
-- Sessoes sem auth.uid() (service_role, cron, pg_cron) passam direto, pelo mesmo
-- motivo da alcada: as rotinas internas de vencimento e de cobranca fazem o
-- UPDATE do status e nao tem JWT. A UI e a API REST sempre passam pelo gatilho.
--
-- Nao tocar: privilégios, policies e CHECKs das duas tabelas ficam como estao
-- (o conjunto de valores ja estava certo). O gatilho de alcada
-- (trg_contas_pagar_alcada_aprovacao) e independente e continua valendo: um
-- UPDATE que caia na matriz mas tambem mude valor_pago/aprovado_por ainda passa
-- pela alcada. Idempotente: CREATE OR REPLACE + DROP TRIGGER IF EXISTS.

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.contas_pagar_transicao_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['pago','parcial','cancelado','vencido']
    WHEN 'vencido'  THEN ARRAY['pago','parcial','cancelado','pendente']
    WHEN 'parcial'  THEN ARRAY['pago','cancelado','pendente','vencido']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['pago','parcial','cancelado','vencido','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_pagar: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '.';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION private.contas_pagar_transicao_status() IS
  'Etapa 100: gatilho BEFORE UPDATE de contas_pagar que recusa transicao de '
  'status fora da matriz (cancelado e terminal; pago so vira parcial por '
  'estorno). Sessoes sem auth.uid() (service_role/cron) passam direto. '
  'SECURITY DEFINER para nao depender da RLS de quem escreve.';

REVOKE ALL ON FUNCTION private.contas_pagar_transicao_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_transicao_status ON public.contas_pagar;

CREATE TRIGGER trg_contas_pagar_transicao_status
  BEFORE UPDATE OF status ON public.contas_pagar
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.contas_pagar_transicao_status();


CREATE OR REPLACE FUNCTION private.contas_receber_transicao_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- 'recebido' e 'pago' sao os dois vocabularios vivos (a conciliacao grava
  -- 'pago' desde 20261206130000; o sync de movimentacao ainda grava 'recebido')
  -- e aceitam as mesmas saidas. A unificacao dos dois e decisao pendente do
  -- dono e nao pertence a esta etapa.
  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','atrasado']
    WHEN 'vencido'  THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','atrasado','pendente']
    WHEN 'atrasado' THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','pendente']
    WHEN 'parcial'  THEN ARRAY['recebido','pago','cancelado','em_acordo','vencido','atrasado','pendente']
    WHEN 'em_acordo' THEN ARRAY['recebido','pago','parcial','cancelado']
    WHEN 'recebido' THEN ARRAY['parcial']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','atrasado','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_receber: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '. '
                   || 'Em acordo so sai por quitacao (recebido/pago), parcial ou cancelamento.';
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION private.contas_receber_transicao_status() IS
  'Etapa 101: gatilho BEFORE UPDATE de contas_receber que recusa transicao de '
  'status fora da matriz. Cancelado e terminal; recebido/pago so voltam para '
  'parcial (estorno); em_acordo so sai por quitacao, parcial ou cancelamento. '
  'Sessoes sem auth.uid() (service_role/cron) passam direto.';

REVOKE ALL ON FUNCTION private.contas_receber_transicao_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_receber_transicao_status ON public.contas_receber;

CREATE TRIGGER trg_contas_receber_transicao_status
  BEFORE UPDATE OF status ON public.contas_receber
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.contas_receber_transicao_status();
