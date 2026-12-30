-- Desfazer de 20261229190500_asaas_entra_uma_vez_no_caixa.sql (#1512, sucede #1483 e #1503).
\set ON_ERROR_STOP on
BEGIN;
DROP TRIGGER IF EXISTS "trg_cobranca_entra_no_caixa" ON public.asaas_payments;
DROP TRIGGER IF EXISTS "trg_pix_tenta_de_novo_no_caixa" ON public.contas_pagar;
DROP TRIGGER IF EXISTS "trg_cobranca_tenta_de_novo_no_caixa" ON public.contas_receber;
DROP TRIGGER IF EXISTS "trg_lancamento_encontra_extrato" ON public.movimentacoes;
DROP TRIGGER IF EXISTS "trg_extrato_encontra_lancamento" ON public.transacoes_bancarias;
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
     OR m.estorno_de IS NOT NULL OR m.conta_pagar_desfeita_id IS NOT NULL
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
      (5, EXISTS (SELECT 1 FROM public.asaas_transfers t
                   WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')), 'pix_enviado',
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
DROP TRIGGER IF EXISTS "trg_lancamento_de_pix_protegido" ON movimentacoes;
CREATE TRIGGER trg_lancamento_de_pix_protegido BEFORE INSERT OR DELETE OR UPDATE OF empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, deleted_at, conta_pagar_id, conta_receber_id, ref_origem, origem ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION private.lancamento_de_pix_protegido();
DROP FUNCTION IF EXISTS private.cobranca_entra_no_caixa();
DROP FUNCTION IF EXISTS private.conta_asaas(uuid);
DROP FUNCTION IF EXISTS private.e_conta_asaas(uuid);
DROP FUNCTION IF EXISTS private.extrato_do_banco_liga();
DROP FUNCTION IF EXISTS private.extrato_encontra_lancamento();
DROP FUNCTION IF EXISTS private.extrato_ja_lancou(uuid,uuid,numeric,text);
DROP FUNCTION IF EXISTS private.lancado_pelo_asaas(text,uuid);
DROP FUNCTION IF EXISTS private.lancamento_encontra_extrato();
DROP FUNCTION IF EXISTS private.liga_ao_extrato(uuid,uuid);
DROP FUNCTION IF EXISTS private.tenta_de_novo_no_caixa();
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM movimentacoes WHERE "conta_receber_desfeita_id" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: movimentacoes.conta_receber_desfeita_id tem dado'; END IF; ALTER TABLE movimentacoes DROP COLUMN IF EXISTS "conta_receber_desfeita_id"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM movimentacoes WHERE "transacao_bancaria_id" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: movimentacoes.transacao_bancaria_id tem dado'; END IF; ALTER TABLE movimentacoes DROP COLUMN IF EXISTS "transacao_bancaria_id"; END $g$;
ALTER TABLE IF EXISTS movimentacoes DROP CONSTRAINT IF EXISTS "movimentacoes_conta_receber_desfeita_id_fkey";
ALTER TABLE IF EXISTS movimentacoes DROP CONSTRAINT IF EXISTS "movimentacoes_transacao_bancaria_id_fkey";
DROP INDEX IF EXISTS public."movimentacoes_cobranca_unica";
DROP INDEX IF EXISTS public."movimentacoes_do_extrato";
DROP INDEX IF EXISTS public."movimentacoes_receber_desfeita";
COMMIT;
