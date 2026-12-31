CREATE OR REPLACE FUNCTION private.cobranca_entra_no_caixa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c_ref text := 'cobranca:' || NEW.id;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_conta uuid;
  v_dia date;
  v_nome text;
  v_ja_lancado numeric;
  m public.movimentacoes%ROWTYPE;
BEGIN
  IF NEW.empresa_id IS NULL OR COALESCE(NEW.valor, 0) <= 0 THEN
    RETURN NULL;
  END IF;
  -- Extrato, conciliação e aviso do banco ao mesmo tempo: um de cada vez.
  PERFORM pg_advisory_xact_lock(hashtextextended('caixa_asaas:' || NEW.empresa_id, 0));
  PERFORM 1 FROM public.contas_receber r WHERE r.id = NEW.conta_receber_id FOR UPDATE;
  SELECT * INTO m FROM public.movimentacoes x WHERE x.ref_origem = c_ref AND x.deleted_at IS NULL;
  v_nome := COALESCE((SELECT r.descricao FROM public.contas_receber r WHERE r.id = NEW.conta_receber_id), NEW.descricao, 'cobrança');

  -- Devolvida ou contestada depois de creditada: entra o contrário, e a conta a receber reabre.
  IF NEW.status <> 'RECEIVED' THEN
    IF m.id IS NOT NULL THEN
      UPDATE public.movimentacoes SET conta_receber_desfeita_id = conta_receber_id, conta_receber_id = NULL,
             ref_origem = ref_origem || ':devolvida:' || id WHERE id = m.id;
      INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, categoria_id, centro_custo_id, created_by, estorno_de)
      VALUES (m.empresa_id, m.conta_bancaria_id, 'saida', m.valor, v_hoje, left('Cobrança devolvida: ' || v_nome, 255),
              'estorno', m.categoria_id, m.centro_custo_id, m.created_by, m.id);
    ELSIF TG_OP = 'INSERT' OR OLD.status NOT IN ('CONFIRMED', 'RECEIVED') THEN
      RETURN NULL;
    END IF;
    -- A conta fica com o que ainda está no caixa. Cartão confirmado e devolvido antes do crédito também reabre.
    UPDATE public.contas_receber r
       SET valor_recebido = q.total,
           status = CASE WHEN r.status IN ('cancelado', 'em_acordo') THEN r.status WHEN q.total >= r.valor THEN 'pago' WHEN q.total > 0 THEN 'parcial' ELSE 'pendente' END,
           data_recebimento = q.dia
      FROM (SELECT COALESCE(sum(x.valor), 0) AS total, max(private.dia_do_lancamento(x.data_movimentacao)) AS dia FROM public.movimentacoes x
             WHERE x.conta_receber_id = NEW.conta_receber_id AND x.tipo = 'entrada' AND x.deleted_at IS NULL) q
     WHERE r.id = NEW.conta_receber_id;
    PERFORM private.avisa_financeiro(NEW.empresa_id, NEW.conta_receber_id, 'cobranca_devolvida', 'Cobrança devolvida',
      format('A cobrança de R$ %s (%s) foi devolvida, contestada ou cancelada depois de paga. A conta a receber voltou a ficar em aberto.',
             translate(to_char(NEW.valor, 'FM999,999,999,990.00'), ',.', '.,'), v_nome), 'conta_receber');
    RETURN NULL;
  END IF;
  IF m.id IS NOT NULL OR private.extrato_ja_lancou(NULL, NEW.conta_receber_id, NEW.valor, c_ref) THEN
    RETURN NULL;
  END IF;

  -- Já tem recebimento lançado e não cabe outro: pode ser este mesmo, posto à mão. Uma pessoa decide.
  SELECT sum(x.valor) INTO v_ja_lancado FROM public.movimentacoes x WHERE x.conta_receber_id = NEW.conta_receber_id AND x.tipo = 'entrada' AND x.deleted_at IS NULL;
  IF v_ja_lancado > 0 AND v_ja_lancado + NEW.valor > (SELECT r.valor FROM public.contas_receber r WHERE r.id = NEW.conta_receber_id) + 0.01 THEN
    PERFORM private.avisa_financeiro(NEW.empresa_id, NEW.conta_receber_id, 'cobranca_sem_caixa', 'Recebimento pode estar em dobro',
      format('O Asaas creditou R$ %s (%s), e a conta já tem R$ %s recebidos. Não lancei de novo. Se o lançamento que está lá for outro dinheiro, desfaça-o, e este entra sozinho.',
             translate(to_char(NEW.valor, 'FM999,999,999,990.00'), ',.', '.,'), v_nome, translate(to_char(v_ja_lancado, 'FM999,999,999,990.00'), ',.', '.,')), 'conta_receber');
    RETURN NULL;
  END IF;

  v_conta := private.conta_asaas(NEW.empresa_id);
  v_dia := LEAST(COALESCE(NEW.data_pagamento, v_hoje), v_hoje);
  -- Sem EXCEPTION WHEN OTHERS: falha de dinheiro tem de aparecer e desfazer o aviso,
  -- para o Asaas reenviar. Engolir o erro deixava a cobranca recebida fora do caixa.
  INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, conta_receber_id, origem, observacoes, ref_origem)
  VALUES (NEW.empresa_id, v_conta, 'entrada', NEW.valor, v_dia, left('Cobrança recebida: ' || v_nome, 255), NEW.conta_receber_id, 'asaas',
          CASE WHEN v_conta IS NULL THEN 'Sem conta Asaas em Contas Bancárias: o saldo não mudou.' END, c_ref);
  IF NEW.valor_liquido > 0 AND NEW.valor_liquido < NEW.valor
     AND NOT EXISTS (SELECT 1 FROM public.movimentacoes x WHERE x.ref_origem = 'cobranca_tarifa:' || NEW.id) THEN
    INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, ref_origem)
    VALUES (NEW.empresa_id, v_conta, 'saida', NEW.valor - NEW.valor_liquido, v_dia, left('Tarifa do Asaas: ' || v_nome, 255), 'asaas', 'cobranca_tarifa:' || NEW.id);
  END IF;
  RETURN NULL;
END
$function$
