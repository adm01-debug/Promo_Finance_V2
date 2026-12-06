-- Etapa 128 (docs/qa/04-PLANO.md:1573) — conciliacao manual assimetrica (ACH-INT-06).
--
-- confirmar_conciliacao_manual(p_transacao_id, p_user_id, p_conta_pagar_id,
--   p_conta_receber_id, p_ajuste_centavos) tinha dois defeitos no corpo:
--
--   1. O ramo contas_pagar gravava status, data_pagamento, valor_pago e updated_at, mas
--      NAO gravava transacao_conciliada_id — o vinculo so existia no lado da transacao.
--      Corrigido (objetivo da etapa 128).
--
--   2. O ramo contas_receber gravava status = 'recebido'. 'recebido' e sinonimo legado de
--      'pago' e a etapa 124 (PR #734) remove ele do CHECK de contas_receber; depois daquela
--      migration este UPDATE passaria a falhar com 23514 e a conciliacao inteira quebraria.
--      Corrigido junto, no mesmo ramo, porque esta funcao e reescrita inteira aqui.
--
-- Estado anterior (pg_get_functiondef em producao, 2026-12-04) esta anexado na PR.
-- Nada mais muda: assinatura, defaults, SECURITY DEFINER, search_path, as quatro checagens
-- de permissao e o UPDATE da transacao sao byte a byte os mesmos.
--
-- As outras duas sobrecargas (uuid,uuid,uuid,numeric) e (uuid,uuid,uuid,uuid,numeric,jsonb)
-- nao sao tocadas.
--
-- Reversao: reaplicar o CREATE OR REPLACE com o texto anterior (na PR).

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
           transacao_conciliada_id = p_transacao_id,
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
