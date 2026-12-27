-- ============================================================
-- pgTAP: saldo do fabricado só com a compra completa (migrations 20261229170200 e 20261229170400)
--   psql "$DATABASE_URL" -f supabase/tests/sql/saldo_so_com_compra_completa.test.sql
-- Tudo entra pela caixa de entrada, como em produção. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(111);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS empresa, gen_random_uuid() AS dono;
INSERT INTO auth.users (id, email) SELECT dono, dono || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, dono, '_t saldo', '12345678000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT dono, empresa, 'financeiro', true FROM _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT dono, 'financeiro', true FROM _fx ON CONFLICT DO NOTHING;
INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id) SELECT '_t Fabrica Saldo', '11.222.333/0001-81', empresa FROM _fx;
CREATE TEMP TABLE _oc (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());

CREATE FUNCTION pg_temp.oc(p text) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO _oc (nome) VALUES (p) ON CONFLICT (nome) DO UPDATE SET nome = excluded.nome RETURNING id $$;
-- Como a função eventos-inbox: pela API, com o papel do servidor. As travas da API valem aqui.
CREATE FUNCTION pg_temp.receber(p_tipo text, p_oc uuid, p_dados jsonb, p_quando timestamptz DEFAULT now(), p_ids jsonb DEFAULT '{}', p_origem text DEFAULT NULL, p_evento uuid DEFAULT gen_random_uuid()) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v boolean; BEGIN
  PERFORM set_config('request.jwt.claim.role', 'service_role', true), set_config('request.jwt.claims', '{"role": "service_role"}', true);
  SET LOCAL ROLE service_role;
  v := public.eventos_receber(p_evento, p_tipo, COALESCE(p_origem, CASE WHEN p_tipo IN ('triagem.ok', 'recebimento.conferido') THEN 'estoki' ELSE 'supply' END), p_quando,
    jsonb_build_object('supply_pedido_compra_id', p_oc::text) || p_ids, p_dados);
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v; END $$;
-- Compra de R$ 1.000: metade na entrada, metade no saldo que espera a triagem.
CREATE FUNCTION pg_temp.pedido(p text, p_quantidade numeric, p_gatilho text DEFAULT 'triagem_aprovada') RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('pagamento.solicitado', o, jsonb_build_object(
    'compra', jsonb_strip_nulls(jsonb_build_object('id', o, 'numero', p, 'valor_total', 1000, 'moeda', 'BRL', 'quantidade_total', p_quantidade)),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'cnpj', '11222333000181', 'razao_social', '_t Fabrica Saldo'),
    'empresa_pagadora', jsonb_build_object('cnpj', '12345678000199', 'razao_social', 'Promo'),
    'banco_pagador', 'inter', 'prioridade', 'diaria', 'forma_pagamento', 'pix',
    'parcelas', jsonb_build_array(
      jsonb_build_object('parcela', 1, 'idempotency_key', o || ':1', 'pagamento_id', gen_random_uuid(), 'numero', 'P1', 'percentual', 50, 'valor', 500, 'gatilho', 'entrada', 'vencimento', CURRENT_DATE + 1),
      jsonb_build_object('parcela', 2, 'idempotency_key', o || ':2', 'pagamento_id', gen_random_uuid(), 'numero', 'P2', 'percentual', 50, 'valor', 500, 'gatilho', p_gatilho, 'vencimento', CURRENT_DATE + 30))))
    FROM pg_temp.oc(p) o $$;
CREATE FUNCTION pg_temp.triagem(p text, p_lote text, p_aprovada numeric, p_liberacao text, p_min int DEFAULT 0) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('triagem.ok', pg_temp.oc(p), jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_lote, 'lote', p_lote,
    'liberacao', p_liberacao, 'quantidade_recebida', p_aprovada, 'quantidade_aprovada', p_aprovada, 'aprovado_em', now())), now() + make_interval(mins => p_min)) $$;
CREATE FUNCTION pg_temp.saldo(p text) RETURNS text LANGUAGE sql AS $$
  SELECT k.liberacao_status || COALESCE(' ' || NULLIF(array_to_string(ARRAY(SELECT x FROM unnest(k.pendencias) x
           WHERE x IN ('triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia', 'quantidade_da_compra_nao_informada', 'compra_incompleta')), ','), ''), '')
    FROM public.pagamento_solicitado_parcelas k WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = 2 $$;
CREATE FUNCTION pg_temp.paga(p text, p_parcela int DEFAULT 2) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.contas_pagar SET status = 'pago', valor_pago = valor
   WHERE id = (SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc(p) AND parcela = p_parcela);
  RETURN 'pagou';
EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;

CREATE FUNCTION pg_temp.encerra(p text, p_total numeric, p_final numeric, p_extra jsonb DEFAULT '{}', p_origem text DEFAULT 'supply') RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); BEGIN
  PERFORM pg_temp.receber('compra.encerrada', pg_temp.oc(p), jsonb_build_object('quantidade_total', p_total, 'quantidade_final', p_final, 'motivo', 'fornecedor sem estoque') || p_extra, now(), '{}', p_origem, v);
  RETURN COALESCE((SELECT e.erro FROM public.evento_inbox_erros e WHERE e.evento_id = v AND e.resolvido_em IS NULL), 'ok');
END $$;

-- 1. 60 de 100 peças ------------------------------------------------------------------
SELECT pg_temp.pedido('A', 100);
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho', 'o saldo nasce retido');
SELECT ok(pg_temp.triagem('A', 'lote-1', 60, 'total'), 'chegam 60 de 100, lote todo aprovado');
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho compra_incompleta', '60 de 100 não liberam o saldo, com o motivo');
SELECT is(pg_temp.paga('A'), 'Parcela aguardando o gatilho "triagem_aprovada": ainda não pode ser paga', 'e a conta não é paga');
SELECT pg_temp.triagem('A', 'lote-1', 60, 'total', 1);
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho compra_incompleta', 'o mesmo lote reenviado não conta duas vezes');
SELECT pg_temp.triagem('A', 'lote-2', 40, 'total', 2);
SELECT is(pg_temp.saldo('A'), 'liberada', 'com as outras 40, libera e o motivo sai');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c WHERE c.metadata ->> 'supply_pedido_compra_id' = pg_temp.oc('A')::text AND c.metadata ->> 'liberacao' = 'liberada'), 2, 'entrada e saldo liberados');

-- Triagem corrigida depois de liberar: volta a reter enquanto não foi paga.
SELECT pg_temp.pedido('V', 100);
SELECT pg_temp.triagem('V', 'v1', 100, 'total');
SELECT is(pg_temp.saldo('V'), 'liberada', '100 de 100: libera');
SELECT pg_temp.triagem('V', 'v1', 60, 'parcial', 1);
SELECT is(pg_temp.saldo('V'), 'aguardando_gatilho triagem_parcial', 'o mesmo lote corrigido para 60: volta a reter');
SELECT is((SELECT (c.metadata ->> 'liberacao') || ' ' || ('aguardando_triagem_aprovada' = ANY (c.tags))::text || ' ' || (k.liberada_por_evento_id IS NULL)::text || ' ' || (c.metadata ? 'liberada_em')::text
             FROM public.pagamento_solicitado_parcelas k JOIN public.contas_pagar c ON c.id = k.conta_pagar_id WHERE k.supply_pedido_compra_id = pg_temp.oc('V') AND k.parcela = 2), 'aguardando_gatilho true true false', 'e a conta mostra que espera');
SELECT is(pg_temp.paga('V'), 'Parcela aguardando o gatilho "triagem_aprovada": ainda não pode ser paga', 'e não se paga');
SELECT is((SELECT liberacao_status FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc('V') AND parcela = 1), 'liberada', 'a entrada não muda');
SELECT pg_temp.triagem('V', 'v2', 40, 'total', 2);
SELECT is(pg_temp.saldo('V'), 'liberada', 'chegaram as outras 40: libera de novo');
SELECT pg_temp.paga('V');
SELECT pg_temp.triagem('V', 'v1', 50, 'parcial', 3);
SELECT is(pg_temp.saldo('V'), 'liberada', 'depois de paga, nada muda');
-- Quantidade da compra vem só do Supply.
SELECT pg_temp.pedido('W', 100);
INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
SELECT gen_random_uuid(), 'pagamento.solicitado', 'estoki', now() + interval '1 hour', jsonb_build_object('supply_pedido_compra_id', pg_temp.oc('W')::text), '{"compra": {"quantidade_total": 10}}';
SELECT pg_temp.triagem('W', 'w1', 60, 'total');
SELECT is(pg_temp.saldo('W'), 'aguardando_gatilho compra_incompleta', 'pedido de outra origem não muda a quantidade comprada');

-- 2. Reprovadas e repescagem -----------------------------------------------------------
SELECT pg_temp.pedido('B', 100);
SELECT pg_temp.triagem('B', 'b1', 70, 'parcial');
SELECT is(pg_temp.saldo('B'), 'aguardando_gatilho triagem_parcial', 'triagem parcial não libera');
SELECT pg_temp.triagem('B', 'b2', 30, 'total', 1);
SELECT is(pg_temp.saldo('B'), 'liberada', 'as 30 repostas completam a compra');

-- Contam as aprovadas; "liberada" é o que segue para a personalização.
CREATE FUNCTION pg_temp.lote(p text, p_id text, p_aprovada numeric, p_extra jsonb, p_min int DEFAULT 0) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('triagem.ok', pg_temp.oc(p), jsonb_build_object('estoki_triagem_id', p_id, 'liberacao', 'parcial', 'quantidade_aprovada', p_aprovada, 'aprovado_em', now()) || p_extra, now() + make_interval(mins => p_min)) $$;
SELECT pg_temp.pedido('B2', 100), pg_temp.lote('B2', 'b2-1', 100, '{"quantidade_liberada": 80, "quantidade_recebida": 100}');
SELECT is(pg_temp.saldo('B2'), 'liberada', '100 aprovadas e 80 liberadas: o saldo sai');
SELECT pg_temp.pedido('B3', 100), pg_temp.lote('B3', 'b3-1', 90, '{"estoki_lote_id": "L3", "quantidade_recebida": 100, "quantidade_reprovada": 10}');
SELECT is(pg_temp.saldo('B3'), 'aguardando_gatilho triagem_parcial', '90 de 100: espera a reposição');
SELECT pg_temp.lote('B3', 'b3-2', 10, '{"estoki_lote_id": "L3", "triagem_origem_id": "b3-1", "quantidade_recebida": 12, "quantidade_reprovada": 2}', 1);
SELECT is(pg_temp.saldo('B3'), 'liberada', 'a reposição completa as 100, mesmo com 2 reprovadas nela');
-- O mesmo lote triado duas vezes do começo conta a peça duas vezes.
SELECT pg_temp.pedido('B4', 100), pg_temp.lote('B4', 'b4-1', 60, '{"estoki_lote_id": "L4", "quantidade_recebida": 60}'), pg_temp.lote('B4', 'b4-2', 60, '{"estoki_lote_id": "L4", "quantidade_recebida": 60}', 1);
SELECT is(pg_temp.saldo('B4'), 'aguardando_gatilho triagem_repetida', 'chegaram 60 no lote e aprovaram 120: não solta, com o motivo');
SELECT is(pg_temp.encerra('B4', 100, 100) || ' ' || pg_temp.saldo('B4'), 'ok aguardando_gatilho triagem_repetida', 'nem com a compra encerrada');
SELECT pg_temp.lote('B4', 'b4-2', 0, '{"estoki_lote_id": "L4", "quantidade_recebida": 60}', 2), pg_temp.lote('B4', 'b4-3', 40, '{"estoki_lote_id": "L5", "quantidade_recebida": 40}', 3);
SELECT is(pg_temp.saldo('B4'), 'liberada', 'corrigida a repetida e com o outro lote: libera, e o motivo sai');
SELECT pg_temp.pedido('B5', 100), pg_temp.lote('B5', 'b5-1', 50, '{"estoki_lote_id": "L6"}'), pg_temp.lote('B5', 'b5-2', 50, '{"estoki_lote_id": "L6"}', 1);
SELECT is(pg_temp.saldo('B5'), 'aguardando_gatilho triagem_repetida', 'sem dizer quanto chegou, duas primeiras triagens do lote: não solta');
-- A parcela que volta a esperar perde a aprovação.
SELECT pg_temp.pedido('B6', 100), pg_temp.lote('B6', 'b6-1', 100, '{"estoki_lote_id": "L7", "quantidade_recebida": 100}');
INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por, status, aprovado_por, aprovado_em)
SELECT k.conta_pagar_id, dono, dono, 'aprovado', dono, now() FROM public.pagamento_solicitado_parcelas k, _fx WHERE k.supply_pedido_compra_id = pg_temp.oc('B6');
UPDATE public.contas_pagar c SET aprovado_por = dono FROM public.pagamento_solicitado_parcelas k, _fx WHERE k.conta_pagar_id = c.id AND k.supply_pedido_compra_id = pg_temp.oc('B6');
SELECT pg_temp.lote('B6', 'b6-1', 95, '{"estoki_lote_id": "L7", "quantidade_recebida": 100}', 1);
SELECT is((SELECT string_agg(k.parcela || ' ' || k.liberacao_status || ' ' || s.status || ' ' || COALESCE(left(s.motivo_rejeicao, 38), '-'), ', ' ORDER BY k.parcela)
             FROM public.pagamento_solicitado_parcelas k JOIN public.solicitacoes_aprovacao s ON s.conta_pagar_id = k.conta_pagar_id WHERE k.supply_pedido_compra_id = pg_temp.oc('B6')),
          '1 liberada aprovado -, 2 aguardando_gatilho rejeitado A compra deixou de estar completa: con', 'triagem corrigida para menos: a aprovação do saldo cai, com o motivo, e a da entrada fica');
SELECT is(pg_temp.saldo('B6') || ' ' || pg_temp.paga('B6'), 'aguardando_gatilho triagem_parcial Parcela aguardando o gatilho "triagem_aprovada": ainda não pode ser paga', 'a correção é aceita, e a conta não se paga');
SELECT pg_temp.lote('B6', 'b6-2', 5, '{"estoki_lote_id": "L7", "triagem_origem_id": "b6-1", "quantidade_recebida": 5}', 2);
SELECT is(pg_temp.saldo('B6') || ' ' || private.pagamento_na_alcada((SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc('B6') AND parcela = 2), 500), 'liberada false', 'completa de novo: libera, mas pede nova aprovação');

-- 3. Sem a informação, fica retido ---------------------------------------------------------
SELECT pg_temp.pedido('C', NULL);
SELECT pg_temp.triagem('C', 'c1', 100, 'total');
SELECT is(pg_temp.saldo('C'), 'aguardando_gatilho quantidade_da_compra_nao_informada', 'o Supply não disse a quantidade: retido');
SELECT pg_temp.pedido('D', 100);
SELECT pg_temp.triagem('D', 'd1', 100, NULL);
SELECT is(pg_temp.saldo('D'), 'liberada', '100 aprovadas de 100, sem dizer se é total: valem as aprovadas');

-- 4. A triagem chega antes do pedido de pagamento --------------------------------------------
SELECT pg_temp.triagem('E', 'e1', 60, 'total');
SELECT pg_temp.pedido('E', 100);
SELECT is(pg_temp.saldo('E'), 'aguardando_gatilho compra_incompleta', '60 de 100 antes do pedido: nasce retido');
SELECT pg_temp.triagem('F', 'f1', 100, 'total');
SELECT pg_temp.pedido('F', 100);
SELECT is(pg_temp.saldo('F'), 'liberada', '100 de 100 antes do pedido: nasce liberado');
SELECT is((SELECT i.tipo FROM public.pagamento_solicitado_parcelas p JOIN public.evento_inbox i ON i.evento_id = p.liberada_por_evento_id
            WHERE p.supply_pedido_compra_id = pg_temp.oc('F') AND p.parcela = 2), 'triagem.ok', 'com o evento que liberou');

-- 5. O resto não muda ---------------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas WHERE parcela = 1 AND liberacao_status <> 'liberada'), 0, 'entrada sempre liberada');
SELECT pg_temp.pedido('G', NULL, 'coleta_liberada');
SELECT pg_temp.receber('compra.coleta_autorizada', pg_temp.oc('G'), jsonb_build_object('autorizada_em', now()));
SELECT is(pg_temp.saldo('G'), 'liberada', 'gravação externa segue com a coleta');
SELECT pg_temp.pedido('H', 100);
SELECT pg_temp.triagem('A', 'lote-9', 100, 'total', 3);
SELECT is(pg_temp.saldo('H'), 'aguardando_gatilho', 'triagem de outra compra não mexe nesta');
SELECT pg_temp.triagem('H', 'h1', 120, 'total');
SELECT is(pg_temp.saldo('H'), 'liberada', 'entrega a mais também completa');
-- 6. Produto liso: o recebimento segue a mesma regra ---------------------------------------------
CREATE FUNCTION pg_temp.recebimento(p text, p_id text, p_pecas numeric, p_divergencia boolean, p_min int DEFAULT 0) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('recebimento.conferido', pg_temp.oc(p), jsonb_strip_nulls(jsonb_build_object('conferido_em', now(), 'com_divergencia', p_divergencia, 'quantidade_recebida', p_pecas)),
    now() + make_interval(mins => p_min), jsonb_build_object('estoki_recebimento_id', p_id)) $$;
SELECT pg_temp.pedido('R', 100, 'recebimento_conferido');
SELECT pg_temp.recebimento('R', 'r1', 60, false);
SELECT is(pg_temp.saldo('R'), 'aguardando_gatilho compra_incompleta', 'liso: 60 de 100 não liberam');
SELECT pg_temp.recebimento('R', 'r1', 60, false, 1);
SELECT is(pg_temp.saldo('R'), 'aguardando_gatilho compra_incompleta', 'o mesmo recebimento reenviado não conta duas vezes');
SELECT pg_temp.recebimento('R', 'r2', 40, true, 2);
SELECT is(pg_temp.saldo('R'), 'aguardando_gatilho recebimento_com_divergencia', 'com divergência não libera');
SELECT pg_temp.recebimento('R', 'r2', 40, false, 3);
SELECT is(pg_temp.saldo('R'), 'liberada', 'divergência resolvida e 100 peças: libera');

-- 7. Compras encerra com menos peças -----------------------------------------------------------------
CREATE FUNCTION pg_temp.valor(p text, p_parcela int DEFAULT 2) RETURNS text LANGUAGE sql AS $$
  SELECT c.valor::numeric(12,2) || ' ' || c.status FROM public.pagamento_solicitado_parcelas k JOIN public.contas_pagar c ON c.id = k.conta_pagar_id
   WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = $2 $$;
CREATE FUNCTION pg_temp.conta_da_compra(p text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ', valor_faltante, valor_a_pagar, valor_a_recuperar) FROM public.compras_encerradas WHERE supply_pedido_compra_id = pg_temp.oc($1) $$;

SELECT pg_temp.pedido('K', 100);
SELECT pg_temp.triagem('K', 'k1', 98, 'parcial');
SELECT is(pg_temp.saldo('K'), 'aguardando_gatilho triagem_parcial', '98 de 100 sem encerramento: retido');
SELECT is(pg_temp.encerra('K', 100, 98), 'ok', 'Compras encerra com 98');
SELECT is(pg_temp.saldo('K') || ' ' || pg_temp.valor('K'), 'liberada 480.00 pendente', 'saldo de 500 vira 480: só as peças aceitas');
SELECT is(pg_temp.conta_da_compra('K'), '20.00 980.00 0.00', 'diferença de R$ 20 guardada para a Diretora');
SELECT is(pg_temp.encerra('K', 100, 98), 'ok', 'repetir o mesmo encerramento não muda nada');
SELECT is(pg_temp.valor('K'), '480.00 pendente', 'nem o valor');
SELECT matches(pg_temp.encerra('K', 100, 90), 'compra já encerrada com 98', 'encerramento diferente vira erro visível');

SELECT pg_temp.pedido('L', 100);
SELECT is(pg_temp.encerra('L', 100, 98), 'ok', 'encerrada antes de a mercadoria chegar');
SELECT is(pg_temp.saldo('L') || ' ' || pg_temp.valor('L'), 'aguardando_gatilho 480.00 pendente', 'o valor muda, mas o saldo segue retido');
SELECT pg_temp.triagem('L', 'l1', 60, 'total');
SELECT is(pg_temp.saldo('L'), 'aguardando_gatilho compra_incompleta', '60 das 98 aceitas não bastam');
SELECT pg_temp.triagem('L', 'l2', 38, 'total', 1);
SELECT is(pg_temp.saldo('L'), 'liberada', 'com 98 aprovadas, libera');

SELECT pg_temp.triagem('M', 'm1', 98, 'parcial');
SELECT pg_temp.encerra('M', 100, 98);
SELECT pg_temp.pedido('M', 100);
SELECT is(pg_temp.saldo('M') || ' ' || pg_temp.valor('M'), 'liberada 480.00 pendente', 'tudo antes do pedido de pagamento: nasce liberado e já pelo valor certo');

SELECT pg_temp.pedido('N', 100);
SELECT is(pg_temp.paga('N', 1), 'pagou', 'a entrada de R$ 500 já saiu');
SELECT pg_temp.triagem('N', 'n1', 30, 'parcial');
SELECT pg_temp.encerra('N', 100, 30);
SELECT is(pg_temp.valor('N'), '0.00 cancelado', '30 peças valem menos que a entrada: não há saldo a pagar');
SELECT is(pg_temp.conta_da_compra('N'), '700.00 300.00 200.00', 'e aparecem R$ 200 a recuperar do fornecedor');

SELECT is((SELECT string_agg(a.titulo || ': ' || a.mensagem, ' | ') FROM public.alertas a, _fx WHERE a.user_id = dono AND a.tipo = 'compra_encerrada'),
          'Valor a recuperar do fornecedor: A compra N foi encerrada com menos peças, e o que já saiu, contando PIX a caminho, passa do devido em R$ 200,00.', 'e o Financeiro é avisado');
SELECT pg_temp.pedido('N2', 100), pg_temp.triagem('N2', 'n2', 30, 'parcial'), pg_temp.encerra('N2', 100, 30);
SELECT is(pg_temp.conta_da_compra('N2') || ' ' || pg_temp.valor('N2') || ' ' || pg_temp.valor('N2', 1), '700.00 300.00 0.00 0.00 cancelado 300.00 pendente', 'entrada ainda não paga: baixa para o devido, e não há o que recuperar');
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx WHERE a.user_id = dono AND a.tipo = 'compra_encerrada'), 1, 'e ninguém é avisado à toa');
SELECT pg_temp.pedido('N3', 100), pg_temp.paga('N3', 1), pg_temp.triagem('N3', 'n3', 90, 'parcial'), pg_temp.encerra('N3', 100, 90);
SELECT is(pg_temp.conta_da_compra('N3') || ' ' || pg_temp.valor('N3') || ' ' || pg_temp.saldo('N3'), '100.00 900.00 0.00 400.00 pendente liberada', 'sinal pago, 90 de 100: saldo de R$ 400');
CREATE TEMP TABLE _dora AS SELECT gen_random_uuid() AS gen, gen_random_uuid() AS solicitacao;
INSERT INTO auth.users (id, email) SELECT gen, gen || '@teste.invalid' FROM _dora;
-- Nenhum pagamento passa do devido: 30 de 100 peças, deve R$ 300. A entrada é de R$ 500.
CREATE FUNCTION pg_temp.conta(p text, p_parcela int DEFAULT 1) RETURNS uuid LANGUAGE sql AS $$
  SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc(p) AND parcela = p_parcela $$;
CREATE FUNCTION pg_temp.grava(p_sql text, OUT r text) LANGUAGE plpgsql AS $$ DECLARE v_dica text; BEGIN EXECUTE p_sql; r := 'ok'; EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS v_dica = PG_EXCEPTION_HINT; r := SQLERRM || '. ' || v_dica; END $$;
CREATE FUNCTION pg_temp.sai(p text, p_total numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('UPDATE public.contas_pagar SET valor_pago = %s, status = CASE WHEN %s >= valor THEN ''pago'' ELSE ''parcial'' END WHERE id = %L', p_total, p_total, pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.pix(p text, p_valor numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('INSERT INTO public.asaas_transfers (asaas_id, idempotency_key, conta_pagar_id, empresa_id, valor, status, user_id) SELECT %1$L, %1$L, id, empresa_id, %2$s, ''PENDING'', %3$L FROM public.contas_pagar WHERE id = %4$L',
    'tr_' || gen_random_uuid(), p_valor, (SELECT dono FROM _fx), pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.banco(p text, p_status text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('UPDATE public.asaas_transfers SET status = %L WHERE conta_pagar_id = %L', p_status, pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.avisos() RETURNS int LANGUAGE sql AS $$ SELECT count(*)::int FROM public.alertas a, _fx WHERE a.user_id = dono AND a.tipo = 'compra_encerrada' $$;
SELECT pg_temp.pedido('G1', 100), pg_temp.sai('G1', 200), pg_temp.triagem('G1', 'g1', 30, 'parcial'), pg_temp.encerra('G1', 100, 30);
SELECT is(pg_temp.conta_da_compra('G1') || ' ' || pg_temp.valor('G1', 1), '700.00 300.00 0.00 300.00 parcial', 'entrada paga em parte: baixa para os R$ 300 devidos');
SELECT is(pg_temp.avisos(), 1, 'e não se fala em valor a recuperar');
SELECT is(pg_temp.sai('G1', 500), 'Este pagamento passa do devido: a compra foi encerrada com menos peças. Nesta conta ainda cabem R$ 300,00.', 'pagar R$ 500 é recusado, com o que ainda cabe');
SELECT is(pg_temp.sai('G1', 300), 'ok', 'os R$ 300 devidos entram');
SELECT pg_temp.pedido('G2', 100), pg_temp.sai('G2', 400), pg_temp.triagem('G2', 'g2', 30, 'parcial');
SELECT is(pg_temp.encerra('G2', 100, 30) || ' ' || pg_temp.conta_da_compra('G2') || ' ' || pg_temp.valor('G2', 1), 'ok 700.00 300.00 100.00 400.00 parcial', 'já saíram R$ 400: nada mais a pagar nela, com R$ 100 a recuperar');
SELECT pg_temp.pedido('G6', 100);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT gen, 'diretora_financeira' FROM _dora;
INSERT INTO public.solicitacoes_aprovacao (id, conta_pagar_id, user_id, solicitado_por, status, aprovado_por, aprovado_em) SELECT solicitacao, pg_temp.conta('G6'), dono, dono, 'aprovado', gen, now() FROM _dora, _fx;
INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id) SELECT solicitacao, gen FROM _dora;
SELECT pg_temp.sai('G6', 400), pg_temp.triagem('G6', 'g6', 30, 'parcial'), pg_temp.encerra('G6', 100, 30);
SELECT is(pg_temp.conta_da_compra('G6') || ' ' || pg_temp.valor('G6', 1), '700.00 300.00 100.00 400.00 pago', 'com a aprovação valendo, a conta fecha');
SELECT is(pg_temp.avisos(), 3, 'e o Financeiro é avisado');
SELECT pg_temp.pedido('G3', 100), pg_temp.pix('G3', 500), pg_temp.triagem('G3', 'g3', 30, 'parcial'), pg_temp.encerra('G3', 100, 30);
SELECT is(pg_temp.conta_da_compra('G3') || ' ' || pg_temp.valor('G3', 1), '700.00 300.00 200.00 500.00 pendente', 'PIX a caminho no encerramento conta como dinheiro que saiu');
SELECT is(pg_temp.sai('G3', 300), 'Este pagamento passa do devido: a compra foi encerrada com menos peças. Nesta conta ainda cabem R$ 300,00.', 'pagar à mão com o PIX a caminho é recusado');
SELECT is(pg_temp.banco('G3', 'FAILED') || ' ' || pg_temp.conta_da_compra('G3') || ' ' || pg_temp.valor('G3', 1), 'ok 700.00 300.00 0.00 300.00 pendente', 'o PIX falhou: a conta baixa para o devido');
SELECT is(pg_temp.pix('G3', 500), 'Este pagamento passa do devido: a compra foi encerrada com menos peças. Nesta conta ainda cabem R$ 300,00.', 'novo PIX de R$ 500 é recusado');
SELECT is(pg_temp.pix('G3', 300) || ' ' || pg_temp.banco('G3', 'DONE'), 'ok ok', 'o de R$ 300 sai');
SELECT pg_temp.pedido('G4', 100), pg_temp.pix('G4', 500), pg_temp.encerra('G4', 100, 30), pg_temp.banco('G4', 'DONE');
SELECT is(pg_temp.sai('G4', 500) || ' ' || pg_temp.conta_da_compra('G4'), 'ok 700.00 300.00 200.00', 'PIX que o banco confirmou é lançado no caixa, mesmo acima do devido');
SELECT pg_temp.pedido('G5', 100), pg_temp.sai('G5', 500), pg_temp.encerra('G5', 100, 30);
SELECT is(pg_temp.grava(format('UPDATE public.contas_pagar SET valor_pago = 0, status = ''pendente'' WHERE id = %L', pg_temp.conta('G5'))), 'ok', 'pagamento desfeito');
SELECT is(pg_temp.conta_da_compra('G5') || ' ' || pg_temp.valor('G5', 1), '700.00 300.00 0.00 300.00 pendente', 'a conta desfeita volta pelo devido');
SELECT is(pg_temp.grava(format('UPDATE public.contas_pagar SET valor = 500 WHERE id = %L', pg_temp.conta('G5'))) || ' ' || pg_temp.sai('G5', 500), 'ok Este pagamento passa do devido: a compra foi encerrada com menos peças. Nesta conta ainda cabem R$ 300,00.', 'aumentar o valor da conta não abre a porta');
SELECT is((SELECT count(*)::int FROM (SELECT pg_temp.encerra('G5', 100, 30), pg_temp.encerra('G5', 100, 30)) x), 1, 'encerramento repetido');
SELECT is(pg_temp.avisos(), 6, 'um aviso por valor a recuperar, sem repetir');
SELECT pg_temp.pedido('P', 100);
SELECT pg_temp.triagem('P', 'p1', 97, 'parcial');
SELECT pg_temp.encerra('P', 100, 97, '{"itens": [{"quantidade_comprada": 50, "quantidade_aceita": 48, "preco_unitario": 12}, {"quantidade_comprada": 50, "quantidade_aceita": 49, "preco_unitario": 5.5}]}');
SELECT is(pg_temp.conta_da_compra('P') || ' ' || pg_temp.valor('P'), '29.50 970.50 0.00 470.50 pendente', 'preços diferentes: desconta o preço de cada peça que faltou');
SELECT pg_temp.pedido('Q', 100);
SELECT pg_temp.triagem('Q', 'q1', 98, 'parcial');
SELECT pg_temp.encerra('Q', 100, 98, '{"preco_unitario": 9}');
SELECT is(pg_temp.conta_da_compra('Q'), '18.00 982.00 0.00', 'com frete no total, desconta só as peças que faltaram');

SELECT pg_temp.pedido('T', 100);
SELECT pg_temp.triagem('T', 't1', 100, 'total');
SELECT pg_temp.paga('T', 1), pg_temp.paga('T');
SELECT pg_temp.encerra('T', 100, 98);
SELECT is(pg_temp.conta_da_compra('T') || ' ' || pg_temp.valor('T'), '20.00 980.00 20.00 500.00 pago', 'encerrada depois de paga: a conta não muda e a diferença fica a recuperar');
SELECT pg_temp.pedido('S', 100);
SELECT matches(pg_temp.encerra('S', 100, 98, '{}', 'estoki'), 'origem não aceita', 'só o Supply encerra');
SELECT matches(pg_temp.encerra('S', 100, 98, '{"motivo": " "}'), 'sem motivo', 'motivo é obrigatório');
SELECT matches(pg_temp.encerra('S', 100, 120), 'inválidas', 'quantidade final maior que a comprada é recusada');
SELECT matches(pg_temp.encerra('S', 100, 98, '{"quantidade_final": "noventa"}'), 'inválidas', 'número escrito por extenso é recusado');
SELECT matches(pg_temp.encerra('S', 100, 98, '{"itens": [{"quantidade_comprada": 100, "quantidade_aceita": 90, "preco_unitario": 10}]}'), 'não fecham', 'itens que não fecham com o total são recusados');
SELECT is(pg_temp.valor('S'), '500.00 pendente', 'e nada muda na conta');
SELECT matches(pg_temp.encerra('S', 1000, 100), 'fala de 1000 peças, e o pedido de pagamento desta compra, de 100', 'encerramento de outra quantidade é recusado, com os dois números');
SELECT is(pg_temp.valor('S'), '500.00 pendente', 'e o saldo não é cancelado');
SELECT is(pg_temp.encerra('X', 1000, 100), 'ok', 'encerramento que chega antes do pedido');
SELECT pg_temp.triagem('X', 'x1', 100, 'total');
SELECT pg_temp.pedido('X', 100);
SELECT is((SELECT k.liberacao_status || ' ' || array_to_string(ARRAY(SELECT x FROM unnest(k.pendencias) x WHERE x LIKE 'encerramento%'), ',') || ' ' || pg_temp.valor('X')
             FROM public.pagamento_solicitado_parcelas k WHERE k.supply_pedido_compra_id = pg_temp.oc('X') AND k.parcela = 2),
          'aguardando_gatilho encerramento_com_outra_quantidade 500.00 pendente', 'pedido de outra quantidade entra, o valor não muda e o saldo fica retido, com o motivo');
-- 8. O Supply reenvia o pedido com outra quantidade -----------------------------------------
SELECT pg_temp.pedido('R1', 100), pg_temp.triagem('R1', 'r1', 60, 'total');
SELECT pg_temp.pedido('R1', 60), pg_temp.triagem('R1', 'r1', 60, 'total', 2);
SELECT is(pg_temp.saldo('R1'), 'aguardando_gatilho compra_incompleta', 'reenviado dizendo 60: vale a quantidade do pedido que criou as parcelas');
SELECT matches(pg_temp.paga('R1'), 'aguardando o gatilho', 'e o saldo não é pago');
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc('R1') AND 'quantidade_mudou_no_supply' = ANY (pendencias)), 2, 'as parcelas avisam que a quantidade mudou no Supply');
SELECT pg_temp.pedido('R2', NULL), pg_temp.receber('pagamento.solicitado', o, jsonb_build_object('compra', jsonb_build_object('id', o, 'quantidade_total', 60), 'parcelas', '[]'::jsonb), now() + interval '1 min') FROM pg_temp.oc('R2') o;
SELECT pg_temp.triagem('R2', 'r2', 60, 'total', 2);
SELECT is(pg_temp.saldo('R2'), 'aguardando_gatilho quantidade_da_compra_nao_informada', 'pedido recusado com erro não informa quantidade');
SELECT is(pg_temp.encerra('R3', 1000, 100), 'ok', 'encerramento errado, antes do pedido');
SELECT pg_temp.pedido('R3', 100), pg_temp.triagem('R3', 'r3', 98, 'total');
SELECT is(pg_temp.encerra('R3', 100, 98), 'ok', 'o certo substitui o errado, que ainda não tinha mexido em valor');
SELECT is(pg_temp.saldo('R3') || ' ' || pg_temp.valor('R3'), 'liberada 480.00 pendente', 'e o saldo sai pelo valor certo');
SELECT pg_temp.pedido('R4', 100), pg_temp.triagem('R4', 'r4', 98, 'parcial'), pg_temp.encerra('R4', 100, 98), pg_temp.pedido('R4', 98), pg_temp.triagem('R4', 'r4', 98, 'parcial', 2);
SELECT is(pg_temp.saldo('R4') || ' ' || pg_temp.valor('R4'), 'liberada 480.00 pendente', 'encerrada e aplicada: o pedido reenviado não prende o saldo');
SELECT matches(pg_temp.encerra('R4', 100, 90), 'compra já encerrada com 98', 'depois de aplicado, outro encerramento continua recusado');
-- O pedido que criou as parcelas veio sem quantidade: vale a maior já informada, em qualquer ordem.
SELECT pg_temp.pedido('R5', NULL), pg_temp.pedido('R5', 100), pg_temp.triagem('R5', 'r5', 60, 'total');
SELECT pg_temp.receber('pagamento.solicitado', o, (SELECT i.dados || jsonb_build_object('compra', (i.dados -> 'compra') || '{"quantidade_total": 60}') FROM public.evento_inbox i
  WHERE i.tipo = 'pagamento.solicitado' AND i.ids ->> 'supply_pedido_compra_id' = o::text LIMIT 1), now() + interval '1 min') FROM pg_temp.oc('R5') o;
SELECT pg_temp.triagem('R5', 'r5', 60, 'total', 2);
SELECT is(pg_temp.saldo('R5'), 'aguardando_gatilho compra_incompleta', 'original sem quantidade, depois 100, depois 60: continua valendo 100');
SELECT pg_temp.receber('pagamento.solicitado', o, (SELECT i.dados || jsonb_build_object('compra', (i.dados -> 'compra') || '{"quantidade_total": 50}') FROM public.evento_inbox i
  WHERE i.tipo = 'pagamento.solicitado' AND i.ids ->> 'supply_pedido_compra_id' = o::text LIMIT 1), now() - interval '30 min') FROM pg_temp.oc('R5') o;
SELECT pg_temp.triagem('R5', 'r5', 60, 'total', 2);
SELECT is(pg_temp.saldo('R5'), 'aguardando_gatilho compra_incompleta', 'aviso atrasado, com data antiga e quantidade menor, não solta o saldo');
SELECT pg_temp.triagem('R5', 'r5b', 40, 'total', 3);
SELECT is(pg_temp.saldo('R5'), 'liberada', 'e libera quando chegam as 40 que faltavam');
-- 9. O pedido volta com outras parcelas ou outro valor -------------------------------------------
CREATE FUNCTION pg_temp.reenvia(p text, p_total numeric, p_valores numeric[], p_quantidade numeric, p_min int) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); o uuid := pg_temp.oc(p); d jsonb := (SELECT i.dados FROM public.evento_inbox i WHERE i.tipo = 'pagamento.solicitado' LIMIT 1); BEGIN
  PERFORM public.eventos_receber(v, 'pagamento.solicitado', 'supply', now() + make_interval(mins => p_min), jsonb_build_object('supply_pedido_compra_id', o::text),
    d || jsonb_build_object('compra', jsonb_build_object('id', o, 'numero', p, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', p_quantidade),
      'parcelas', (SELECT jsonb_agg(jsonb_build_object('parcela', n, 'idempotency_key', o || ':' || n, 'pagamento_id', gen_random_uuid(), 'numero', p || n, 'percentual', round(100 * x / p_total),
        'valor', x, 'gatilho', CASE WHEN n = 1 AND cardinality(p_valores) > 1 THEN 'entrada' ELSE 'triagem_aprovada' END, 'vencimento', CURRENT_DATE + 30)) FROM unnest(p_valores) WITH ORDINALITY u(x, n))));
  RETURN COALESCE((SELECT e.erro FROM public.evento_inbox_erros e WHERE e.evento_id = v AND e.resolvido_em IS NULL), 'ok');
END $$;
CREATE FUNCTION pg_temp.contas(p text) RETURNS text LANGUAGE sql AS $$
  SELECT count(*) || ' conta(s) de ' || sum(c.valor)::numeric(12, 2) FROM public.contas_pagar c JOIN public.pagamento_solicitado_parcelas k ON k.conta_pagar_id = c.id WHERE k.supply_pedido_compra_id = pg_temp.oc($1) $$;
SELECT is(pg_temp.reenvia('S1', 1000, '{1000}', 60, 0), 'ok', 'pedido de uma parcela, 60 peças');
SELECT matches(pg_temp.reenvia('S1', 1000, '{500,500}', 100, 1), 'já existe pedido de pagamento com 1 parcela', 'volta em duas parcelas: recusado, com o motivo');
SELECT is(pg_temp.contas('S1'), '1 conta(s) de 1000.00', 'e a compra continua com uma conta de R$ 1.000');
SELECT is(pg_temp.reenvia('S1', 1000, '{1000}', 60, 2), 'ok', 'reenvio idêntico continua aceito');
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc('S1') AND pendencias && '{valor_mudou_no_supply,quantidade_mudou_no_supply}'), 0, 'sem aviso, porque nada mudou');
SELECT is(pg_temp.reenvia('S1', 800, '{800}', 60, 3), 'ok', 'volta com valor menor');
SELECT is(pg_temp.contas('S1') || (SELECT ' ' || ('valor_mudou_no_supply' = ANY (pendencias)) FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc('S1')), '1 conta(s) de 1000.00 true', 'vale o valor do primeiro, com aviso');

SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE public.compras_encerradas SET valor_a_recuperar = 0 $$, '42501', NULL, 'ninguém altera o encerramento pela API');
RESET ROLE;

SELECT ok(NOT has_function_privilege('authenticated', 'private.liberar_parcelas(uuid,uuid,text)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'private.saldo_retido(uuid,text,jsonb)', 'EXECUTE'), 'só o servidor libera');

SELECT * FROM finish();
ROLLBACK;
