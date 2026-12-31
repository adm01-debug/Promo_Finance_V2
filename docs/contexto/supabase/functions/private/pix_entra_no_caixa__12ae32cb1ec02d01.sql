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
  v_ja_lancado numeric;
  m public.movimentacoes%ROWTYPE;
BEGIN
  IF NEW.empresa_id IS NULL OR NEW.valor IS NULL THEN
    RETURN NULL;
  END IF;
  -- Extrato, conciliação e aviso do banco ao mesmo tempo: um de cada vez.
  PERFORM pg_advisory_xact_lock(hashtextextended('caixa_asaas:' || NEW.empresa_id, 0));
  PERFORM 1 FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id FOR UPDATE;
  -- O lançamento em vigor deste PIX, se houver.
  SELECT * INTO m FROM public.movimentacoes x
   WHERE x.ref_origem = 'pix:' || NEW.id AND NOT EXISTS (SELECT 1 FROM public.movimentacoes e WHERE e.estorno_de = x.id);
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
  IF m.id IS NOT NULL OR private.extrato_ja_lancou(NEW.conta_pagar_id, NULL, NEW.valor, 'pix:' || NEW.id) THEN
    RETURN NULL;   -- já está no caixa
  END IF;
  -- A conta Asaas da empresa, em Contas Bancárias. Sem ela, a saída entra sem conta e o saldo não se mexe.
  v_conta_bancaria := private.conta_asaas(NEW.empresa_id);
  SELECT c.descricao, c.status = 'cancelado' INTO v_descricao, v_cancelada FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
  -- Já tem saída lançada e não cabe outra: pode ser esta mesma. Uma pessoa decide.
  SELECT sum(x.valor) INTO v_ja_lancado FROM public.movimentacoes x WHERE x.conta_pagar_id = NEW.conta_pagar_id AND x.tipo = 'saida' AND x.deleted_at IS NULL;
  IF v_ja_lancado > 0 AND v_ja_lancado + NEW.valor > (SELECT c.valor FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id) + 0.01 THEN
    PERFORM private.avisa_financeiro(NEW.empresa_id, NEW.conta_pagar_id, 'pix_sem_caixa', 'Pagamento pode estar em dobro',
      format('O banco confirmou o PIX de R$ %s (%s), e a conta já tem R$ %s pagos. Não lancei de novo. Se o lançamento que está lá for este mesmo PIX, desfaça-o, e este entra sozinho. Se for outro dinheiro, o fornecedor recebeu a mais.',
             translate(to_char(NEW.valor, 'FM999,999,999,990.00'), ',.', '.,'), COALESCE(v_descricao, 'sem descrição'), translate(to_char(v_ja_lancado, 'FM999,999,999,990.00'), ',.', '.,')), 'conta_pagar');
    RETURN NULL;
  END IF;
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
$function$
