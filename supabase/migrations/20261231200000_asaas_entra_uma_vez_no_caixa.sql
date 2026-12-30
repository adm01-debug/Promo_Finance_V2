-- Cobrança recebida entra sozinha no caixa, e o extrato não lança de novo o que o Asaas já lançou (E708).
--
-- 1. Quando o Asaas credita a cobrança, nasce a entrada, uma vez por cobrança, com a tarifa ao lado.
--    Devolvida ou contestada, entra o contrário e a conta a receber reabre.
-- 2. O mesmo dinheiro não entra duas vezes: a linha do extrato se liga ao lançamento que já existe, em
--    qualquer ordem de chegada. Conciliar à mão uma conta que o Asaas já lançou também só liga os dois.
-- 3. Com PIX a caminho, ninguém registra pagamento à mão na mesma conta.

ALTER TABLE public.movimentacoes ADD COLUMN IF NOT EXISTS conta_receber_desfeita_id uuid REFERENCES public.contas_receber(id) ON DELETE RESTRICT;
ALTER TABLE public.movimentacoes ADD COLUMN IF NOT EXISTS transacao_bancaria_id uuid REFERENCES public.transacoes_bancarias(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.movimentacoes.conta_receber_desfeita_id IS 'A conta que este recebimento quitava, antes de ser devolvido.';
COMMENT ON COLUMN public.movimentacoes.transacao_bancaria_id IS 'A linha do extrato que mostra este lançamento automático do Asaas.';
CREATE INDEX IF NOT EXISTS movimentacoes_receber_desfeita ON public.movimentacoes (conta_receber_desfeita_id) WHERE conta_receber_desfeita_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS movimentacoes_do_extrato ON public.movimentacoes (transacao_bancaria_id) WHERE transacao_bancaria_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS movimentacoes_cobranca_unica ON public.movimentacoes (ref_origem) WHERE ref_origem LIKE 'cobranca%';

-- 1. O extrato e o Asaas falam do mesmo dinheiro ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.e_conta_asaas(p_conta uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.contas_bancarias b WHERE b.id = p_conta AND (b.codigo_banco = '461' OR concat_ws(' ', b.banco, b.nome) ILIKE '%asaas%'))
$function$;

-- Lançamento que o Asaas fez, ou o contrário dele.
CREATE OR REPLACE FUNCTION private.lancado_pelo_asaas(p_ref text, p_estorno_de uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(p_ref ~ '^(pix|cobranca|cobranca_tarifa):', false)
      OR EXISTS (SELECT 1 FROM public.movimentacoes o WHERE o.id = p_estorno_de AND o.ref_origem ~ '^(pix|cobranca):')
$function$;

-- Já conciliado antes da confirmação: o lançamento da conciliação passa a ser o do Asaas. Saída de outro banco é outro dinheiro.
CREATE OR REPLACE FUNCTION private.extrato_ja_lancou(p_conta_pagar uuid, p_conta_receber uuid, p_valor numeric, p_ref text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.movimentacoes m SET ref_origem = p_ref
   WHERE m.id = (SELECT x.id FROM public.movimentacoes x
                  WHERE (x.conta_pagar_id = p_conta_pagar OR x.conta_receber_id = p_conta_receber) AND x.origem = 'conciliacao'
                    AND x.tipo = CASE WHEN p_conta_pagar IS NOT NULL THEN 'saida' ELSE 'entrada' END
                    AND x.ref_origem IS NULL AND x.deleted_at IS NULL AND abs(x.valor - p_valor) <= 0.01 AND private.e_conta_asaas(x.conta_bancaria_id)
                  ORDER BY x.created_at LIMIT 1 FOR UPDATE);
  RETURN FOUND;
END
$function$;

-- Liga um lançamento automático a uma linha do extrato ainda sem dono: mesma conta, sentido e valor, até 5 dias.
CREATE OR REPLACE FUNCTION private.liga_ao_extrato(p_movimentacao uuid, p_transacao uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.movimentacoes SET transacao_bancaria_id = p_transacao WHERE id = p_movimentacao;
  UPDATE public.transacoes_bancarias SET status = 'confirmado', conciliada = true, data_confirmacao = now() WHERE id = p_transacao;
END
$function$;

-- Logica comum (nao e funcao de gatilho): o gatilho so passa NEW. Chamar uma funcao
-- RETURNS trigger por PERFORM estoura 0A000 em tempo de execucao e derrubava calado
-- todo lancamento de extrato (laudo do Comex, #1512).
CREATE OR REPLACE FUNCTION private.extrato_do_banco_liga(p_trx public.transacoes_bancarias)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_par uuid;
  v_empresa uuid;
BEGIN
  IF COALESCE(p_trx.conciliada, false) OR p_trx.deleted_at IS NOT NULL OR NOT private.e_conta_asaas(p_trx.conta_bancaria_id) THEN
    RETURN;
  END IF;
  -- Extrato e aviso do banco ao mesmo tempo: um espera o outro, e o segundo encontra o primeiro.
  SELECT b.empresa_id INTO v_empresa FROM public.contas_bancarias b WHERE b.id = p_trx.conta_bancaria_id;
  PERFORM pg_advisory_xact_lock(hashtextextended('caixa_asaas:' || v_empresa, 0));
  SELECT m.id INTO v_par FROM public.movimentacoes m
     WHERE m.conta_bancaria_id = p_trx.conta_bancaria_id AND m.transacao_bancaria_id IS NULL AND m.deleted_at IS NULL
       AND m.origem <> 'conciliacao' AND private.lancado_pelo_asaas(m.ref_origem, m.estorno_de)
       AND m.tipo = CASE WHEN p_trx.tipo::text IN ('debito', 'saida', 'despesa') OR p_trx.valor < 0 THEN 'saida' ELSE 'entrada' END
       AND abs(m.valor - abs(p_trx.valor)) <= 0.01 AND abs(private.dia_do_lancamento(m.data_movimentacao) - p_trx.data) <= 5
     ORDER BY abs(private.dia_do_lancamento(m.data_movimentacao) - p_trx.data), m.created_at LIMIT 1;
  IF FOUND THEN
    PERFORM private.liga_ao_extrato(v_par, p_trx.id);
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION private.lancamento_encontra_extrato(p_mov public.movimentacoes)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_par uuid;
  v_empresa uuid;
BEGIN
  -- So o lancamento que nasceu do Asaas procura linha no extrato (#1483/#1503): um
  -- lancamento posicionado a mao nao pode ser sequestrado por uma linha parecida.
  IF NOT private.lancado_pelo_asaas(p_mov.ref_origem, p_mov.estorno_de) THEN
    RETURN;
  END IF;
  SELECT t.id INTO v_par FROM public.transacoes_bancarias t
     WHERE t.conta_bancaria_id = p_mov.conta_bancaria_id AND NOT COALESCE(t.conciliada, false) AND t.deleted_at IS NULL
       AND p_mov.tipo = CASE WHEN t.tipo::text IN ('debito', 'saida', 'despesa') OR t.valor < 0 THEN 'saida' ELSE 'entrada' END
       AND abs(p_mov.valor - abs(t.valor)) <= 0.01 AND abs(private.dia_do_lancamento(p_mov.data_movimentacao) - t.data) <= 5
     ORDER BY abs(private.dia_do_lancamento(p_mov.data_movimentacao) - t.data), t.created_at LIMIT 1 FOR UPDATE;
  IF FOUND AND NOT EXISTS (SELECT 1 FROM public.transacoes_bancarias t WHERE t.id = v_par AND t.conciliada) THEN
    PERFORM private.liga_ao_extrato(p_mov.id, v_par);
  END IF;
END
$function$;


CREATE OR REPLACE FUNCTION public.confirmar_conciliacao_manual(p_transacao_id uuid, p_user_id uuid, p_conta_pagar_id uuid DEFAULT NULL::uuid, p_conta_receber_id uuid DEFAULT NULL::uuid, p_ajuste_centavos numeric DEFAULT 0)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_empresa uuid;
  v_conta_bancaria uuid;
  v_data date;
  v_valor_transacao numeric;
  v_valor_titulo numeric;
  v_saldo_aberto numeric;
  v_ja_compensado numeric;
  v_diferenca numeric;
  v_tipo_mov text;
  c_tolerancia CONSTANT numeric := 0.01;
  v_automatico uuid;
  v_conciliada boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT cb.empresa_id, cb.id, tb.data, abs(coalesce(tb.valor, 0))
    INTO v_empresa, v_conta_bancaria, v_data, v_valor_transacao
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

  -- Um de cada vez, na mesma linha e na mesma conta: quem chega depois vê o que o outro fez.
  PERFORM 1 FROM public.contas_pagar cp WHERE cp.id = p_conta_pagar_id FOR UPDATE;
  PERFORM 1 FROM public.contas_receber cr WHERE cr.id = p_conta_receber_id FOR UPDATE;
  SELECT tb.status = 'confirmado' INTO v_conciliada FROM public.transacoes_bancarias tb WHERE tb.id = p_transacao_id FOR UPDATE;
  IF v_conciliada THEN
    -- Já ligada sozinha ao lançamento desta mesma conta: nada a fazer.
    IF EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.transacao_bancaria_id = p_transacao_id AND m.deleted_at IS NULL
                 AND (m.conta_pagar_id = p_conta_pagar_id OR m.conta_receber_id = p_conta_receber_id)) THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'Esta linha do extrato já foi conciliada' USING ERRCODE = 'P0001';
  END IF;
  -- O Asaas já lançou este pagamento ou recebimento: só liga os dois. Linha de outro banco é outro dinheiro.
  IF private.e_conta_asaas(v_conta_bancaria) THEN
    SELECT m.id INTO v_automatico FROM public.movimentacoes m
     WHERE (m.conta_pagar_id = p_conta_pagar_id OR m.conta_receber_id = p_conta_receber_id)
       AND m.ref_origem ~ '^(pix|cobranca):' AND m.origem <> 'conciliacao'
       AND m.transacao_bancaria_id IS NULL AND m.deleted_at IS NULL AND abs(m.valor - v_valor_transacao) <= c_tolerancia
     ORDER BY m.created_at LIMIT 1;
    IF FOUND THEN
      PERFORM private.liga_ao_extrato(v_automatico, p_transacao_id);
      UPDATE public.transacoes_bancarias SET confirmado_por = v_uid WHERE id = p_transacao_id;
      RETURN;
    END IF;
  END IF;

  IF p_conta_pagar_id IS NOT NULL THEN
    SELECT cp.valor,
           coalesce(cp.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_pagar cp
     WHERE cp.id = p_conta_pagar_id;
  ELSIF p_conta_receber_id IS NOT NULL THEN
    SELECT cr.valor,
           coalesce(cr.valor_ajuste_conciliacao, 0)
      INTO v_valor_titulo, v_ja_compensado
      FROM public.contas_receber cr
     WHERE cr.id = p_conta_receber_id;
  ELSE
    v_valor_titulo := v_valor_transacao;
  END IF;

  IF (p_conta_pagar_id IS NOT NULL OR p_conta_receber_id IS NOT NULL) THEN
    v_saldo_aberto := public.saldo_aberto_titulo(p_conta_pagar_id, p_conta_receber_id);

    IF v_saldo_aberto <= c_tolerancia THEN
      RAISE EXCEPTION 'conciliacao_titulo_sem_saldo' USING ERRCODE = 'P0001';
    END IF;

    v_diferenca := abs(v_valor_transacao - v_saldo_aberto);

    -- Aceita: diferença dentro de 1 centavo; ou diferença já registrada como
    -- compensação no título; ou ajuste explícito coerente com a diferença.
    IF v_diferenca > c_tolerancia
       AND abs(v_diferenca - abs(v_ja_compensado)) > c_tolerancia
       AND abs(v_diferenca - abs(coalesce(p_ajuste_centavos, 0))) > c_tolerancia THEN
      RAISE EXCEPTION
        'conciliacao_valor_divergente: transacao=% saldo_aberto=% diferenca=%',
        v_valor_transacao, v_saldo_aberto, v_diferenca
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.transacoes_bancarias
     SET status = 'confirmado',
         conciliada = true,
         data_confirmacao = now(),
         confirmado_por = v_uid
   WHERE id = p_transacao_id;

  -- O dinheiro entra no caixa como movimentacao vinculada ao titulo, pelo valor
  -- QUE A TRANSACAO MOVIMENTOU; fn_sync_valor_pago_movimentacao deriva
  -- valor_pago/valor_recebido, data e status (parcial x pago/recebido) somando
  -- o que ja foi pago antes.
  IF p_conta_pagar_id IS NOT NULL THEN
    UPDATE public.contas_pagar
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_pagar_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_pagar_id = p_conta_pagar_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'entrada'
      ELSE 'saida'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_pagar_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_pagar_id, 'conciliacao', v_uid
    );

    -- O estorno só existe para fechar titulo baixado a mais: ele zera o saldo
    -- em aberto, então o titulo vira "pendente" e nunca "parcial".
    IF v_tipo_mov = 'entrada'
       AND public.saldo_aberto_titulo(p_conta_pagar_id, NULL) <= c_tolerancia THEN
      UPDATE public.contas_pagar
         SET status = 'pendente', data_pagamento = NULL
       WHERE id = p_conta_pagar_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;

  IF p_conta_receber_id IS NOT NULL THEN
    UPDATE public.contas_receber
       SET valor_ajuste_conciliacao = coalesce(p_ajuste_centavos, 0),
           transacao_conciliada_id = p_transacao_id,
           updated_at = now()
     WHERE id = p_conta_receber_id;

    v_tipo_mov := CASE
      WHEN EXISTS (
        SELECT 1 FROM public.movimentacoes
         WHERE conta_receber_id = p_conta_receber_id
           AND origem = 'conciliacao'
           AND deleted_at IS NULL
      ) THEN 'saida'
      ELSE 'entrada'
    END;

    INSERT INTO public.movimentacoes (
      empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao,
      descricao, conta_receber_id, origem, created_by
    ) VALUES (
      v_empresa, v_conta_bancaria, v_tipo_mov, v_valor_transacao, v_data,
      'Conciliacao bancaria', p_conta_receber_id, 'conciliacao', v_uid
    );

    IF v_tipo_mov = 'saida'
       AND public.saldo_aberto_titulo(NULL, p_conta_receber_id) <= c_tolerancia THEN
      UPDATE public.contas_receber
         SET status = 'pendente', data_recebimento = NULL
       WHERE id = p_conta_receber_id
         AND status IN ('pago', 'parcial');
    END IF;
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION private.extrato_encontra_lancamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_trx public.transacoes_bancarias%ROWTYPE;
  v_mov public.movimentacoes%ROWTYPE;
BEGIN
  -- Cada ramo mora numa funcao propria e recebe a linha do tipo da SUA tabela:
  -- plpgsql resolve NEW em tempo de execucao, mas a chamada tipada nao perdoa
  -- passar a linha de `movimentacoes` onde a funcao pede `transacoes_bancarias`.
  IF TG_TABLE_NAME = 'transacoes_bancarias' THEN
    v_trx := NEW;
    PERFORM private.extrato_do_banco_liga(v_trx);
  ELSIF TG_TABLE_NAME = 'movimentacoes' THEN
    v_mov := NEW;
    PERFORM private.lancamento_encontra_extrato(v_mov);
  END IF;
  RETURN NULL;
END
$function$;

-- Um gatilho por tabela, cada um com o WHEN so das colunas que aquela tabela tem.
-- O despacho fica em private.extrato_encontra_lancamento(), que so olha TG_TABLE_NAME.
DROP TRIGGER IF EXISTS trg_extrato_encontra_lancamento ON public.transacoes_bancarias;
DROP TRIGGER IF EXISTS trg_lancamento_encontra_extrato ON public.movimentacoes;
CREATE TRIGGER trg_lancamento_encontra_extrato AFTER INSERT ON public.movimentacoes
  FOR EACH ROW WHEN (NEW.conta_bancaria_id IS NOT NULL AND (NEW.ref_origem IS NOT NULL OR NEW.estorno_de IS NOT NULL)) EXECUTE FUNCTION private.extrato_encontra_lancamento();
CREATE TRIGGER trg_extrato_encontra_lancamento AFTER INSERT ON public.transacoes_bancarias
  FOR EACH ROW WHEN (NEW.conta_bancaria_id IS NOT NULL) EXECUTE FUNCTION private.extrato_encontra_lancamento();

CREATE OR REPLACE FUNCTION public.desfazer_conciliacao_manual(p_transacao_id uuid, p_user_id uuid)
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

  -- O que o Asaas confirmou fica no caixa: só a ligação com o extrato se desfaz.
  UPDATE public.movimentacoes SET transacao_bancaria_id = NULL WHERE transacao_bancaria_id = p_transacao_id;
  UPDATE public.movimentacoes m SET origem = CASE WHEN m.ref_origem LIKE 'pix:%' THEN 'pix' ELSE 'asaas' END
   WHERE m.deleted_at IS NULL AND m.origem = 'conciliacao' AND (m.ref_origem LIKE 'pix:%' OR m.ref_origem LIKE 'cobranca%')
     AND (m.conta_pagar_id IN (SELECT cp.id FROM public.contas_pagar cp WHERE cp.transacao_conciliada_id = p_transacao_id)
          OR m.conta_receber_id IN (SELECT cr.id FROM public.contas_receber cr WHERE cr.transacao_conciliada_id = p_transacao_id));

  -- O lancamento que a confirmacao criou sai do caixa antes de reabrir o
  -- titulo, para o trigger de sincronia recalcular com o que restou.
  UPDATE public.movimentacoes
     SET deleted_at = now()
   WHERE deleted_at IS NULL
     AND origem = 'conciliacao'
     AND (conta_pagar_id IN (
            SELECT cp.id FROM public.contas_pagar cp
             WHERE cp.transacao_conciliada_id = p_transacao_id
          )
          OR conta_receber_id IN (
            SELECT cr.id FROM public.contas_receber cr
             WHERE cr.transacao_conciliada_id = p_transacao_id
          ));

  UPDATE public.transacoes_bancarias
     SET status = 'pendente',
         conciliada = false,
         data_confirmacao = NULL,
         confirmado_por = NULL
   WHERE id = p_transacao_id;

  UPDATE public.contas_pagar
     SET transacao_conciliada_id = NULL,
         valor_ajuste_conciliacao = NULL,
         updated_at = now()
   WHERE transacao_conciliada_id = p_transacao_id;

  UPDATE public.contas_receber
     SET transacao_conciliada_id = NULL,
         valor_ajuste_conciliacao = NULL,
         updated_at = now()
   WHERE transacao_conciliada_id = p_transacao_id;
END
$function$;

-- 2. A cobrança recebida -----------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.conta_asaas(p_empresa uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT b.id FROM public.contas_bancarias b
   WHERE b.empresa_id = p_empresa AND COALESCE(b.ativo, true) AND (b.codigo_banco = '461' OR concat_ws(' ', b.banco, b.nome) ILIKE '%asaas%')
   ORDER BY b.codigo_banco = '461' DESC NULLS LAST, b.created_at LIMIT 1
$function$;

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
$function$;
DROP TRIGGER IF EXISTS trg_cobranca_entra_no_caixa ON public.asaas_payments;
CREATE TRIGGER trg_cobranca_entra_no_caixa AFTER INSERT OR UPDATE OF status ON public.asaas_payments
  FOR EACH ROW WHEN (NEW.status IN ('RECEIVED', 'REFUNDED', 'CHARGEBACK', 'CANCELLED')) EXECUTE FUNCTION private.cobranca_entra_no_caixa();

-- O gatilho antigo public.trigger_asaas_settlement (public.handle_asaas_payment_settlement)
-- fazia o mesmo lancamento por outro caminho: marcava a conta a receber como paga e inseria
-- a entrada em movimentacoes. Com os dois ligados, TODO recebimento entrava em dobro no caixa
-- (provado no replay: 'pago 2000.00 entrada 1000.00, entrada 1000.00'). Fica desligado; a
-- funcao continua no banco, sem uso, para nao apagar o que outro agente pode estar medindo.
DROP TRIGGER IF EXISTS trigger_asaas_settlement ON public.asaas_payments;

-- 3. O PIX: mesma procura no extrato, e nada à mão com ele a caminho ------------------------------------------------------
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
  -- Com PIX a caminho, registrar à mão contaria o mesmo dinheiro duas vezes quando o banco confirmasse.
  IF v_depois > v_antes AND auth.uid() IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.asaas_transfers t WHERE t.conta_pagar_id = NEW.id AND COALESCE(t.status, '') NOT IN ('DONE', 'FAILED', 'CANCELLED')) THEN
    RAISE EXCEPTION 'Há um PIX a caminho para esta conta. Espere a confirmação do banco: ele entra sozinho no caixa' USING ERRCODE = '42501';
  END IF;
  -- O PIX que o banco confirmou só registra o que aconteceu.
  IF v_depois > v_antes AND COALESCE(current_setting('app.pix_confirmado', true), '') <> NEW.id::text THEN
    PERFORM private.confere_devido_da_compra(NEW.id, private.ja_saiu(NEW.id, v_depois));
  END IF;
  RETURN NEW;
END
$function$;

-- Desfeito o que ocupava o lugar, o PIX ou a cobrança que esperava entra.
CREATE OR REPLACE FUNCTION private.impedimento_desfazer(p_movimentacao_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('codigo', x.codigo, 'motivo', x.motivo, 'rota', x.rota)
    FROM public.movimentacoes m
    LEFT JOIN public.contas_pagar c ON c.id = m.conta_pagar_id,
    LATERAL (VALUES
      (1, m.conta_pagar_desfeita_id IS NOT NULL, 'ja_desfeito', 'Este pagamento já foi desfeito.', NULL),
      (2, m.tipo <> 'saida' OR c.id IS NULL OR m.deleted_at IS NOT NULL, 'nao_e_pagamento', 'Este lançamento não paga uma conta.', NULL),
      (3, c.deleted_at IS NOT NULL OR c.status = 'cancelado', 'conta_fora_de_uso', 'A conta está cancelada ou na lixeira.', NULL),
      (4, m.origem = 'conciliacao' OR c.transacao_conciliada_id IS NOT NULL, 'conciliado',
          'O pagamento está conciliado com o extrato. Desfaça primeiro na tela Conciliação.', '/conciliacao'),
      -- O que foi lançado à mão se desfaz mesmo com PIX na conta, desde que ele não esteja a caminho.
      (5, COALESCE(m.ref_origem, '') LIKE 'pix:%' OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                   WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('DONE', 'FAILED', 'CANCELLED')), 'pix_enviado',
          'O dinheiro saiu por PIX. Peça a devolução a quem recebeu e registre a entrada quando ela chegar.', NULL),
      (6, EXISTS (SELECT 1 FROM public.fechamentos_tributarios f
                   WHERE f.empresa_id = m.empresa_id AND f.status = 'fechado'
                     AND f.ano = extract(year FROM private.dia_do_lancamento(m.data_movimentacao))::int
                     AND f.mes = extract(month FROM private.dia_do_lancamento(m.data_movimentacao))::int), 'mes_fechado',
          'O mês do pagamento está fechado. Reabra em Tributário > Fechamento Mensal.', '/tributario/fechamento-mensal'),
      (7, m.origem IS DISTINCT FROM 'manual', 'nao_manual', 'Só pagamento registrado à mão se desfaz por aqui.', NULL)
    ) x(ordem, vale, codigo, motivo, rota)
   WHERE m.id = p_movimentacao_id AND x.vale
   ORDER BY x.ordem LIMIT 1
$function$;
CREATE OR REPLACE FUNCTION private.tenta_de_novo_no_caixa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'contas_pagar' THEN
    UPDATE public.asaas_transfers t SET status = t.status WHERE t.conta_pagar_id = NEW.id AND t.status = 'DONE'
       AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'pix:' || t.id AND m.deleted_at IS NULL);
  ELSE
    UPDATE public.asaas_payments p SET status = p.status WHERE p.conta_receber_id = NEW.id AND p.status = 'RECEIVED'
       AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'cobranca:' || p.id AND m.deleted_at IS NULL);
  END IF;
  RETURN NULL;
END
$function$;
DROP TRIGGER IF EXISTS trg_pix_tenta_de_novo_no_caixa ON public.contas_pagar;
CREATE TRIGGER trg_pix_tenta_de_novo_no_caixa AFTER UPDATE OF valor_pago ON public.contas_pagar
  FOR EACH ROW WHEN (COALESCE(NEW.valor_pago, 0) < COALESCE(OLD.valor_pago, 0)) EXECUTE FUNCTION private.tenta_de_novo_no_caixa();
DROP TRIGGER IF EXISTS trg_cobranca_tenta_de_novo_no_caixa ON public.contas_receber;
CREATE TRIGGER trg_cobranca_tenta_de_novo_no_caixa AFTER UPDATE OF valor_recebido ON public.contas_receber
  FOR EACH ROW WHEN (COALESCE(NEW.valor_recebido, 0) < COALESCE(OLD.valor_recebido, 0)) EXECUTE FUNCTION private.tenta_de_novo_no_caixa();

-- 4. Os lançamentos automáticos não mudam por fora, e o devolvido fica fora da contabilidade -------------------------------
CREATE OR REPLACE FUNCTION private.lancamento_de_pix_protegido()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role') THEN
    -- Entrou sem conta bancária: ligar à conta do banco, uma vez, pode. O resto não muda.
    IF TG_OP = 'UPDATE' AND (OLD.ref_origem LIKE 'pix:%' OR OLD.ref_origem LIKE 'cobranca%') AND OLD.conta_bancaria_id IS NULL AND NEW.conta_bancaria_id IS NOT NULL
       AND to_jsonb(NEW) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' = to_jsonb(OLD) - 'conta_bancaria_id' - 'observacoes' - 'updated_at' THEN
      RETURN NEW;
    END IF;
    IF TG_OP <> 'INSERT' AND (OLD.ref_origem LIKE 'pix:%' OR OLD.ref_origem LIKE 'cobranca%' OR OLD.transacao_bancaria_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Lançamento confirmado pelo Asaas não muda nem se exclui' USING ERRCODE = '42501';
    END IF;
    IF TG_OP <> 'DELETE' AND (NEW.ref_origem LIKE 'pix:%' OR NEW.ref_origem LIKE 'cobranca%' OR NEW.transacao_bancaria_id IS NOT NULL OR NEW.conta_receber_desfeita_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Este lançamento nasce com a confirmação do Asaas' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END
$function$;
DROP TRIGGER IF EXISTS trg_lancamento_de_pix_protegido ON public.movimentacoes;
CREATE TRIGGER trg_lancamento_de_pix_protegido
  BEFORE INSERT OR DELETE OR UPDATE OF empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, deleted_at, conta_pagar_id,
    conta_receber_id, conta_receber_desfeita_id, transacao_bancaria_id, ref_origem, origem ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.lancamento_de_pix_protegido();

CREATE OR REPLACE FUNCTION public.contabilizar_movimentacao_registro(m movimentacoes)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_categoria uuid;
  v_regra public.regras_contabilizacao_automatica%ROWTYPE;
  v_lanc uuid;
  v_hist text;
  v_conta_cat uuid;
  v_deb uuid;
  v_cred uuid;
BEGIN
  IF m.deleted_at IS NOT NULL OR m.transferencia_id IS NOT NULL
     OR m.origem = 'transferencia' OR m.empresa_id IS NULL
     -- Pagamento desfeito e o seu contrário: um anula o outro, nada a contabilizar.
     OR m.estorno_de IS NOT NULL OR m.conta_pagar_desfeita_id IS NOT NULL OR m.conta_receber_desfeita_id IS NOT NULL
     OR COALESCE(m.valor, 0) <= 0 THEN
    RETURN 'ignorada';
  END IF;

  -- Idempotência: uma movimentação gera no máximo um lançamento VIGENTE.
  -- Lançamento 'cancelado' (estorno da exclusão ou substituição por
  -- alteração em fn_saldo_movimentacao) não bloqueia a recontabilização.
  -- A origem legada entra aqui (correcao da #340): um lancamento
  -- 'financeiro_movimentacao' ainda vigente tambem impede um segundo
  -- lancamento para a mesma movimentacao.
  IF EXISTS (SELECT 1 FROM public.lancamentos_contabeis
              WHERE origem IN ('movimentacao', 'financeiro_movimentacao')
                AND origem_id = m.id
                AND status IS DISTINCT FROM 'cancelado') THEN
    RETURN 'duplicado';
  END IF;

  BEGIN
    -- Escopo por empresa (correcao da #340): sem o filtro, mover a
    -- movimentacao para outra empresa mantendo conta_pagar_id/conta_receber_id
    -- copiava a categoria -- e logo o plano_conta_id -- do tenant anterior para
    -- uma partida declarada na empresa nova. trg_sync_valor_pago nao dispara
    -- nesse UPDATE (seu UPDATE OF nao inclui empresa_id nem conta_bancaria_id),
    -- portanto o vinculo cruzado chega aqui intacto.
    SELECT COALESCE(
             (SELECT categoria_id FROM public.contas_pagar
               WHERE id = m.conta_pagar_id AND empresa_id = m.empresa_id),
             (SELECT categoria_id FROM public.contas_receber
               WHERE id = m.conta_receber_id AND empresa_id = m.empresa_id))
      INTO v_categoria;

    -- Regra mais específica primeiro: categoria igual > genérica; tipo
    -- (entrada/saida) igual > sem tipo; depois prioridade.
    SELECT * INTO v_regra
      FROM public.regras_contabilizacao_automatica r
     WHERE r.empresa_id = m.empresa_id AND r.tipo_evento = 'movimentacao' AND r.ativo
       AND (r.categoria_id = v_categoria OR r.categoria_id IS NULL)
       AND (NULLIF(r.condicoes->>'tipo', '') IS NULL OR r.condicoes->>'tipo' = m.tipo)
     ORDER BY (r.categoria_id IS NOT NULL) DESC,
              (NULLIF(r.condicoes->>'tipo', '') IS NOT NULL) DESC,
              r.prioridade ASC NULLS LAST, r.created_at
     LIMIT 1;

    IF NOT FOUND THEN
      INSERT INTO public.eventos_contabilizacao_log
        (empresa_id, tipo_evento, evento, evento_id, status, detalhe)
      VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
              'sem_regra', 'Nenhuma regra ativa encontrada');
      RETURN 'sem_regra';
    END IF;

    -- Regra genérica + categoria com conta contábil: o lado de resultado usa a
    -- conta da categoria (saída -> débito; entrada -> crédito).
    v_deb := v_regra.conta_debito_id;
    v_cred := v_regra.conta_credito_id;
    IF v_regra.categoria_id IS NULL AND v_categoria IS NOT NULL THEN
      SELECT plano_conta_id INTO v_conta_cat FROM public.categorias
        WHERE id = v_categoria AND empresa_id = m.empresa_id;
      IF v_conta_cat IS NOT NULL THEN
        IF m.tipo = 'saida' THEN v_deb := v_conta_cat;
        ELSIF m.tipo = 'entrada' THEN v_cred := v_conta_cat;
        END IF;
      END IF;
    END IF;

    v_hist := replace(replace(replace(v_regra.historico_template,
                '{descricao}', COALESCE(m.descricao, '')),
                '{valor}', to_char(m.valor, 'FM999999999990.00')),
                '{data}', m.data_movimentacao::date::text);

    INSERT INTO public.lancamentos_contabeis
      (empresa_id, data_lancamento, historico, origem, origem_id, valor_total, status, created_by)
    VALUES (m.empresa_id, m.data_movimentacao::date, v_hist, 'movimentacao', m.id,
            m.valor, 'confirmado', m.created_by)
    RETURNING id INTO v_lanc;

    INSERT INTO public.partidas_contabeis
      (lancamento_id, empresa_id, conta_contabil_id, tipo, valor, historico_complementar, ordem)
    VALUES
      (v_lanc, m.empresa_id, v_deb,  'debito',  m.valor, v_hist, 1),
      (v_lanc, m.empresa_id, v_cred, 'credito', m.valor, v_hist, 2);

    INSERT INTO public.eventos_contabilizacao_log
      (empresa_id, tipo_evento, evento, evento_id, regra_id, lancamento_id, status)
    VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
            v_regra.id, v_lanc, 'sucesso')
    -- uq_eventos_contab_sucesso admite 1 'sucesso' por movimentação: na
    -- recontabilização o registro passa a apontar o lançamento vigente.
    ON CONFLICT (tipo_evento, evento_id) WHERE status = 'sucesso'
    -- empresa_id e created_at tambem (correcao da #340): sem empresa_id o log
    -- guardava a empresa ANTIGA junto dos identificadores contabeis da NOVA, e
    -- eventos_contab_select autoriza leitura por empresa_acessivel(empresa_id)
    -- -- usuarios do tenant anterior enxergariam lancamento_id/regra_id do
    -- tenant novo, e o sucesso nao apareceria para a empresa de destino. Sem
    -- created_at a recontabilizacao herdava a data do primeiro sucesso e podia
    -- nao entrar nos 50 registros mais recentes de useContabilizacaoQueries.
    DO UPDATE SET empresa_id = EXCLUDED.empresa_id,
                  lancamento_id = EXCLUDED.lancamento_id,
                  regra_id = EXCLUDED.regra_id,
                  created_at = now(),
                  detalhe = 'recontabilizada após alteração/restauração da movimentação';
    RETURN 'sucesso';
  EXCEPTION WHEN OTHERS THEN
    -- Nunca bloquear a movimentação financeira por causa da contabilidade.
    INSERT INTO public.eventos_contabilizacao_log
      (empresa_id, tipo_evento, evento, evento_id, regra_id, status, detalhe)
    VALUES (m.empresa_id, 'movimentacao', 'movimentacao.criada', m.id,
            v_regra.id, 'erro', left(SQLERRM, 500));
    RETURN 'erro';
  END;
END;
$function$;
REVOKE ALL ON FUNCTION private.extrato_ja_lancou(uuid, uuid, numeric, text), private.liga_ao_extrato(uuid, uuid), private.extrato_encontra_lancamento(),
  private.conta_asaas(uuid), private.cobranca_entra_no_caixa(), private.e_conta_asaas(uuid), private.lancado_pelo_asaas(text, uuid), private.tenta_de_novo_no_caixa(),
  private.extrato_do_banco_liga(public.transacoes_bancarias), private.lancamento_encontra_extrato(public.movimentacoes) FROM PUBLIC, anon, authenticated;

-- 5. Cobrança já creditada antes desta migration, ainda sem lançamento -------------------------------------------------------
UPDATE public.asaas_payments p SET status = 'RECEIVED'
 WHERE p.status = 'RECEIVED' AND NOT EXISTS (SELECT 1 FROM public.movimentacoes m WHERE m.ref_origem = 'cobranca:' || p.id);
