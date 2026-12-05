-- ============================================================================
-- Etapa 124 (ACH-RN-04) — contas_receber deixa de aceitar os sinônimos de status
-- ----------------------------------------------------------------------------
-- contas_receber_status_check aceita hoje 8 valores, com dois pares de
-- sinônimos: 'pago'/'recebido' (quitação) e 'vencido'/'atrasado' (atraso).
-- contas_pagar já passou por este saneamento em 20261113181400.
--
-- Grafia canônica decidida: 'pago' para quitação e 'vencido' para atraso — é
-- o que o caminho de escrita vivo emite (fn_sync_valor_pago_movimentacao,
-- registrar_pagamento_titulo/registrar_recebimento_titulo da etapa 121 e a
-- baixa em massa da 122). 'recebido' só saía de confirmar_conciliacao e
-- confirmar_conciliacao_manual (20260831153000:933,1020); 'atrasado' já não
-- tem gravador desde a remoção de update_contas_receber_status.
--
-- Problema: enquanto os dois sinônimos são aceitos, qualquer leitor que
-- filtre por um deles produz número errado (etapa 123 padronizou os leitores
-- do front; a etapa 125 faz o mesmo nas views). Este arquivo:
--   1. troca o literal 'recebido' por 'pago' nas duas funções de conciliação
--      (senão o CHECK novo derruba a conciliação com 23514 em produção);
--   2. normaliza o dado existente (recebido→pago, atrasado→vencido);
--   3. troca a constraint, ADD NOT VALID + VALIDATE, como o precedente.
--
-- O domínio mantém 'parcial' e 'em_acordo': não são sinônimos — 'em_acordo' é
-- o estado do título vinculado a acordo de parcelamento ativo
-- (20260924193300) e 'parcial' é o pagamento incompleto.
--
-- Dado em produção antes desta migration (2026-12-06): recebido 2, vencido 4,
-- cancelado 14, zero linhas em pago/atrasado/em_acordo.
--
-- Reversão:
--   ALTER TABLE public.contas_receber DROP CONSTRAINT IF EXISTS contas_receber_status_check;
--   ALTER TABLE public.contas_receber ADD CONSTRAINT contas_receber_status_check
--     CHECK (status IN ('pendente','recebido','pago','vencido','cancelado','parcial','atrasado','em_acordo'));
--   (o dado normalizado não volta a receber as grafias antigas; nenhum leitor
--   depende delas depois da etapa 123)
-- ============================================================================

-- 1. Gravadores: 'recebido' -> 'pago' (corpo idêntico ao de 20260831153000,
--    só o literal do status muda; assinaturas e comentários preservados).
CREATE OR REPLACE FUNCTION public.confirmar_conciliacao(
  p_conciliacao_id uuid,
  p_user_id uuid,
  p_transacao_id uuid DEFAULT NULL::uuid,
  p_conta_pagar_id uuid DEFAULT NULL::uuid,
  p_conta_receber_id uuid DEFAULT NULL::uuid,
  p_ajuste_centavos numeric DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  UPDATE public.conciliacoes
     SET status = 'confirmado'
   WHERE id = p_conciliacao_id;

  IF p_transacao_id IS NOT NULL THEN
    UPDATE public.transacoes_bancarias
       SET status = 'conciliado',
           conciliada = true,
           data_confirmacao = now(),
           confirmado_por = p_user_id
     WHERE id = p_transacao_id;
  END IF;

  IF p_conta_pagar_id IS NOT NULL THEN
    UPDATE public.contas_pagar
       SET status = 'pago',
           data_pagamento = now(),
           valor_pago = valor + p_ajuste_centavos
     WHERE id = p_conta_pagar_id;
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
       SET status = 'pago',
           data_recebimento = now(),
           valor_recebido = valor + p_ajuste_centavos
     WHERE id = p_conta_receber_id;
  END IF;
END
$function$;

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

  IF p_conta_pagar_id IS NOT NULL THEN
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

  IF p_conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
       SET status = 'pago',
           data_recebimento = coalesce(
             data_recebimento,
             (SELECT data FROM public.transacoes_bancarias WHERE id = p_transacao_id)
           ),
           valor_recebido = valor + p_ajuste_centavos,
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_receber_id;
  END IF;
END
$function$;

-- 2. Normalização do dado (antes da constraint, como o backfill de
--    20261130033000 vem antes da policy).
UPDATE public.contas_receber SET status = 'pago' WHERE status = 'recebido';
UPDATE public.contas_receber SET status = 'vencido' WHERE status = 'atrasado';

-- 3. Constraint única, sem os sinônimos.
ALTER TABLE public.contas_receber DROP CONSTRAINT IF EXISTS chk_contas_receber_status;
ALTER TABLE public.contas_receber DROP CONSTRAINT IF EXISTS contas_receber_status_check;
ALTER TABLE public.contas_receber ADD CONSTRAINT contas_receber_status_check
  CHECK (status IN ('pendente', 'pago', 'vencido', 'cancelado', 'parcial', 'em_acordo')) NOT VALID;
ALTER TABLE public.contas_receber VALIDATE CONSTRAINT contas_receber_status_check;

COMMENT ON COLUMN public.contas_receber.status IS
  'pendente | pago (quitado; valor_recebido >= valor) | vencido (em atraso) | parcial | cancelado | em_acordo (vinculado a acordo de parcelamento ativo, fora da régua). Etapa 124 removeu os sinônimos recebido (usar pago) e atrasado (usar vencido).';