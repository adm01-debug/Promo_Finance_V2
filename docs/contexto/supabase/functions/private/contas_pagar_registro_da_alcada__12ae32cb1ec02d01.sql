CREATE OR REPLACE FUNCTION private.contas_pagar_registro_da_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_com_pagamento boolean;
BEGIN
  IF NOT private.sessao_da_api() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Quem lançou é quem está logado.
    IF v_uid IS NOT NULL THEN
      NEW.user_id := v_uid;
    END IF;
    NEW.aprovado_por := NULL;
    -- A parcela do Supply quitada só com crédito do fornecedor (valor 0, lançada pelo
    -- servidor) é a única que nasce paga: não há dinheiro a sair.
    IF (NEW.status IN ('pago', 'parcial') OR COALESCE(NEW.valor_pago, 0) > 0)
       AND (v_uid IS NOT NULL OR NEW.valor > 0 OR COALESCE(NEW.valor_pago, 0) > 0) THEN
      RAISE EXCEPTION 'Conta a pagar nasce em aberto'
        USING ERRCODE = '42501',
              HINT = 'Cadastre a conta, peça a aprovação quando for o caso e registre o pagamento.';
    END IF;
    RETURN NEW;
  END IF;

  v_com_pagamento := OLD.status IN ('pago', 'parcial') OR COALESCE(OLD.valor_pago, 0) > 0
    OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                WHERE t.conta_pagar_id = OLD.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))
    OR EXISTS (SELECT 1 FROM public.movimentacoes m
                WHERE m.conta_pagar_id = OLD.id AND m.tipo = 'saida' AND m.deleted_at IS NULL);

  IF TG_OP = 'DELETE' THEN
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'Conta com pagamento não é excluída' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Quem lançou a conta não muda' USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id THEN
    IF NEW.fornecedor_id IS NULL THEN
      RAISE EXCEPTION 'Conta de fornecedor não fica sem fornecedor'
        USING ERRCODE = '42501', HINT = 'Troque pelo fornecedor certo ou cancele a conta.';
    END IF;
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'O fornecedor de conta com pagamento não muda' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF v_com_pagamento AND NEW.fornecedor_id IS NULL
     AND private.recebedor_digitado(NEW.fornecedor_nome, NEW.fornecedor_documento)
         IS DISTINCT FROM private.recebedor_digitado(OLD.fornecedor_nome, OLD.fornecedor_documento) THEN
    RAISE EXCEPTION 'O fornecedor de conta com pagamento não muda' USING ERRCODE = '42501';
  END IF;
  IF private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    INSERT INTO private.contas_dispensadas_depois (conta_pagar_id, categoria_id, trocada_por)
    VALUES (NEW.id, NEW.categoria_id, v_uid) ON CONFLICT (conta_pagar_id) DO NOTHING;
  END IF;
  IF OLD.status = 'pago' AND NEW.valor > OLD.valor THEN
    RAISE EXCEPTION 'Conta paga não aumenta de valor'
      USING ERRCODE = '42501', HINT = 'Lance a diferença em outra conta.';
  END IF;
  RETURN NEW;
END
$function$
