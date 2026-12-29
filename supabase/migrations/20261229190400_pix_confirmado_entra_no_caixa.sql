-- PIX confirmado pelo banco entra sozinho no caixa (E708).
--
-- Antes, a confirmação só mudava o estado da transferência, e a conta continuava em aberto até alguém
-- lançar à mão. Agora a saída nasce com a confirmação, uma vez por transferência, e a conta se atualiza.
-- Se o lançamento não puder ser feito, a confirmação fica gravada do mesmo jeito e o Financeiro é avisado.

-- 1. Uma saída por transferência, e só o banco a escreve -----------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS movimentacoes_pix_unico ON public.movimentacoes (ref_origem) WHERE ref_origem LIKE 'pix:%';

CREATE OR REPLACE FUNCTION private.lancamento_de_pix_protegido()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role') THEN
    -- Entrou sem conta bancária: ligar à conta do banco, uma vez, pode. O resto não muda.
    IF TG_OP = 'UPDATE' AND OLD.ref_origem LIKE 'pix:%' AND OLD.conta_bancaria_id IS NULL AND NEW.conta_bancaria_id IS NOT NULL
       AND to_jsonb(NEW) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' = to_jsonb(OLD) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' THEN
      RETURN NEW;
    END IF;
    IF TG_OP <> 'INSERT' AND OLD.ref_origem LIKE 'pix:%' THEN
      RAISE EXCEPTION 'Lançamento confirmado pelo Asaas não muda nem se exclui' USING ERRCODE = '42501';
    END IF;
    IF TG_OP <> 'DELETE' AND NEW.ref_origem LIKE 'pix:%' THEN
      RAISE EXCEPTION 'Este lançamento nasce com a confirmação do Asaas' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END
$function$;
DROP TRIGGER IF EXISTS trg_lancamento_de_pix_protegido ON public.movimentacoes;
CREATE TRIGGER trg_lancamento_de_pix_protegido
  BEFORE INSERT OR DELETE OR UPDATE OF empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, deleted_at, conta_pagar_id,
    conta_receber_id, ref_origem, origem ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.lancamento_de_pix_protegido();

-- 2. O lançamento ---------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.pix_entra_no_caixa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_conta_bancaria uuid;
  v_descricao text;
  v_cancelada boolean;
  m public.movimentacoes%ROWTYPE;
BEGIN
  IF NEW.empresa_id IS NULL OR NEW.valor IS NULL THEN
    RETURN NULL;
  END IF;
  -- O lançamento em vigor deste PIX, se houver.
  SELECT * INTO m FROM public.movimentacoes x
   WHERE x.ref_origem = 'pix:' || NEW.id AND NOT EXISTS (SELECT 1 FROM public.movimentacoes e WHERE e.estorno_de = x.id) FOR UPDATE;
  -- O banco voltou atrás depois de confirmar: entra o contrário, e a conta reabre.
  IF NEW.status <> 'DONE' THEN
    IF m.id IS NOT NULL THEN
      PERFORM set_config('app.desfazer_pagamento', COALESCE(m.conta_pagar_id::text, ''), true);
      UPDATE public.movimentacoes SET conta_pagar_desfeita_id = conta_pagar_id, conta_pagar_id = NULL, ref_origem = ref_origem || ':devolvido:' || id WHERE id = m.id;
      INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, categoria_id, centro_custo_id, created_by, estorno_de)
      VALUES (m.empresa_id, m.conta_bancaria_id, 'entrada', m.valor, (now() AT TIME ZONE 'America/Sao_Paulo')::date,
              left('PIX devolvido: ' || COALESCE(m.descricao, ''), 255), 'estorno', m.categoria_id, m.centro_custo_id, m.created_by, m.id);
      -- A data do pagamento volta à do último que ficou, ou some.
      UPDATE public.contas_pagar c
         SET data_pagamento = (SELECT max(private.dia_do_lancamento(x.data_movimentacao)) FROM public.movimentacoes x
                                WHERE x.conta_pagar_id = c.id AND x.tipo = 'saida' AND x.deleted_at IS NULL)
       WHERE c.id = m.conta_pagar_id;
      PERFORM set_config('app.desfazer_pagamento', '', true);
    END IF;
    RETURN NULL;
  END IF;
  IF m.id IS NOT NULL THEN
    RETURN NULL;   -- já está no caixa
  END IF;
  -- A conta Asaas da empresa, em Contas Bancárias. Sem ela, a saída entra sem conta e o saldo não se mexe.
  SELECT b.id INTO v_conta_bancaria FROM public.contas_bancarias b
   WHERE b.empresa_id = NEW.empresa_id AND COALESCE(b.ativo, true)
     AND (b.codigo_banco = '461' OR concat_ws(' ', b.banco, b.nome) ILIKE '%asaas%')
   ORDER BY b.codigo_banco = '461' DESC NULLS LAST, b.created_at LIMIT 1;
  SELECT c.descricao, c.status = 'cancelado' INTO v_descricao, v_cancelada FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
  BEGIN
    PERFORM set_config('app.pix_confirmado', COALESCE(NEW.conta_pagar_id::text, ''), true);
    INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, conta_pagar_id, origem, observacoes, ref_origem, created_by)
    VALUES (NEW.empresa_id, v_conta_bancaria, 'saida', NEW.valor, (now() AT TIME ZONE 'America/Sao_Paulo')::date,
            left('PIX: ' || COALESCE(v_descricao, NEW.descricao, 'transferência'), 255), NEW.conta_pagar_id, 'pix',
            CASE WHEN v_conta_bancaria IS NULL THEN 'Sem conta Asaas em Contas Bancárias: o saldo não mudou.' END, 'pix:' || NEW.id, NEW.user_id);
    PERFORM set_config('app.pix_confirmado', '', true);
    IF v_cancelada THEN
      PERFORM private.avisa_financeiro(NEW.empresa_id, NEW.conta_pagar_id, 'pix_de_conta_cancelada', 'PIX saiu de uma conta cancelada',
        format('O banco confirmou o PIX de R$ %s (%s) depois de a conta ser cancelada. O dinheiro saiu: combine a devolução.',
               translate(to_char(NEW.valor, 'FM999,999,999,990.00'), ',.', '.,'), v_descricao), 'conta_pagar');
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('app.pix_confirmado', '', true);
    PERFORM private.avisa_financeiro(NEW.empresa_id, NEW.conta_pagar_id, 'pix_sem_caixa', 'PIX saiu e não entrou no caixa',
      format('O banco confirmou o PIX de R$ %s (%s), mas o lançamento não foi feito: %s', translate(to_char(NEW.valor, 'FM999,999,999,990.00'), ',.', '.,'),
             COALESCE(v_descricao, NEW.descricao, 'sem descrição'), SQLERRM), 'conta_pagar');
  END;
  RETURN NULL;
END
$function$;
DROP TRIGGER IF EXISTS trg_pix_entra_no_caixa ON public.asaas_transfers;
CREATE TRIGGER trg_pix_entra_no_caixa AFTER INSERT OR UPDATE OF status ON public.asaas_transfers
  FOR EACH ROW WHEN (NEW.status IN ('DONE', 'FAILED', 'CANCELLED')) EXECUTE FUNCTION private.pix_entra_no_caixa();
REVOKE ALL ON FUNCTION private.pix_entra_no_caixa(), private.lancamento_de_pix_protegido() FROM PUBLIC, anon, authenticated;

-- 3. O que já saiu de uma conta, agora sem dúvida: o pago mais o PIX que ainda não entrou no caixa ------------------------
CREATE OR REPLACE FUNCTION private.ja_saiu(p_conta_pagar_id uuid, p_pago numeric, p_menos uuid DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(p_pago, 0) + COALESCE(sum(t.valor), 0)
    FROM public.asaas_transfers t
   WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')
     AND t.id IS DISTINCT FROM p_menos
     AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'pix:' || t.id AND m.deleted_at IS NULL)
$function$;

CREATE OR REPLACE FUNCTION private.pagamento_dentro_do_devido()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_antes numeric;
  v_depois numeric;
BEGIN
  IF TG_TABLE_NAME = 'asaas_transfers' THEN
    IF NEW.conta_pagar_id IS NOT NULL AND COALESCE(NEW.status, '') NOT IN ('FAILED', 'CANCELLED') THEN
      SELECT private.ja_saiu(c.id, c.valor_pago, NEW.id) INTO v_antes FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
      PERFORM private.confere_devido_da_compra(NEW.conta_pagar_id, COALESCE(v_antes, 0) + NEW.valor);
    END IF;
    RETURN NEW;
  END IF;
  v_antes := GREATEST(COALESCE(OLD.valor_pago, 0), CASE WHEN OLD.status = 'pago' THEN OLD.valor ELSE 0 END);
  v_depois := GREATEST(COALESCE(NEW.valor_pago, 0), CASE WHEN NEW.status = 'pago' THEN NEW.valor ELSE 0 END);
  -- O PIX que o banco confirmou só registra o que aconteceu.
  IF v_depois > v_antes AND COALESCE(current_setting('app.pix_confirmado', true), '') <> NEW.id::text THEN
    PERFORM private.confere_devido_da_compra(NEW.id, private.ja_saiu(NEW.id, v_depois));
  END IF;
  RETURN NEW;
END
$function$;

-- 4. PIX já confirmado antes desta migration entra agora --------------------------------------------------------------------
UPDATE public.asaas_transfers t SET status = 'DONE'
 WHERE t.status = 'DONE' AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'pix:' || t.id)
   AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.conta_pagar_id = t.conta_pagar_id AND m.tipo = 'saida' AND m.deleted_at IS NULL);
