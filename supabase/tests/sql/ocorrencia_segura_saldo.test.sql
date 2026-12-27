-- ============================================================
-- pgTAP: ocorrência aberta segura o saldo, resolvida solta (migration 20261229190300)
--   psql "$DATABASE_URL" -f supabase/tests/sql/ocorrencia_segura_saldo.test.sql
-- Tudo entra pela caixa de entrada, com o papel do servidor, como em produção.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(45);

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
           WHERE x IN ('ocorrencia_aberta', 'ocorrencia_sem_valor', 'aguarda_encerramento', 'triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia', 'quantidade_da_compra_nao_informada', 'compra_incompleta')), ','), ''), '')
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

CREATE FUNCTION pg_temp.valor(p text, p_parcela int DEFAULT 2) RETURNS text LANGUAGE sql AS $$
  SELECT c.valor::numeric(12,2) || ' ' || c.status FROM public.pagamento_solicitado_parcelas k JOIN public.contas_pagar c ON c.id = k.conta_pagar_id
   WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = $2 $$;
CREATE FUNCTION pg_temp.conta(p text, p_parcela int DEFAULT 1) RETURNS uuid LANGUAGE sql AS $$
  SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc(p) AND parcela = p_parcela $$;
CREATE FUNCTION pg_temp.grava(p_sql text, OUT r text) LANGUAGE plpgsql AS $$ BEGIN EXECUTE p_sql; r := 'ok'; EXCEPTION WHEN OTHERS THEN r := SQLERRM; END $$;
CREATE FUNCTION pg_temp.sai(p text, p_total numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('UPDATE public.contas_pagar SET valor_pago = %s, status = CASE WHEN %s >= valor THEN ''pago'' ELSE ''parcial'' END WHERE id = %L', p_total, p_total, pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.pix(p text, p_valor numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('INSERT INTO public.asaas_transfers (asaas_id, idempotency_key, conta_pagar_id, empresa_id, valor, status, user_id, chave_pix, tipo_chave) SELECT %1$L, %1$L, id, empresa_id, %2$s, ''PENDING'', %3$L, ''x'', ''EVP'' FROM public.contas_pagar WHERE id = %4$L',
    'tr_' || gen_random_uuid(), p_valor, (SELECT dono FROM _fx), pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.banco(p text, p_status text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('UPDATE public.asaas_transfers SET status = %L WHERE conta_pagar_id = %L', p_status, pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.erro(p_evento uuid) RETURNS text LANGUAGE sql AS $$ SELECT COALESCE((SELECT e.erro FROM public.evento_inbox_erros e WHERE e.evento_id = p_evento AND e.resolvido_em IS NULL), 'ok') $$;
CREATE FUNCTION pg_temp.abre(p text, p_id text, p_min int, p_pecas numeric DEFAULT 5, p_origem text DEFAULT 'estoki') RETURNS text LANGUAGE plpgsql AS $$ DECLARE v uuid := gen_random_uuid(); BEGIN
  PERFORM pg_temp.receber('ocorrencia.aberta', pg_temp.oc(p), jsonb_build_object('ocorrencia_id', p_id, 'quantidade_divergente', p_pecas, 'motivo', 'defeito'), now() + make_interval(mins => p_min), '{"champions_item_id": "i1"}', p_origem, v);
  RETURN pg_temp.erro(v); END $$;
CREATE FUNCTION pg_temp.resolve(p text, p_id text, p_min int, p_desfecho text, p_valor text DEFAULT NULL, p_origem text DEFAULT 'supply') RETURNS text LANGUAGE plpgsql AS $$ DECLARE v uuid := gen_random_uuid(); BEGIN
  PERFORM pg_temp.receber('ocorrencia.resolvida', pg_temp.oc(p), jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', p_id, 'resolvida_em', now() + make_interval(mins => p_min), 'desfecho', p_desfecho, 'valor_abatimento', to_jsonb(p_valor::numeric))), now() + make_interval(mins => p_min), '{}', p_origem, v);
  RETURN pg_temp.erro(v); END $$;
CREATE FUNCTION pg_temp.ajuste(p text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ', valor_abatido::numeric(12, 2), valor_a_pagar::numeric(12, 2), valor_a_recuperar::numeric(12, 2)) FROM public.compras_ajustes WHERE supply_pedido_compra_id = pg_temp.oc($1) $$;
CREATE FUNCTION pg_temp.recado() RETURNS text LANGUAGE sql AS $$ SELECT string_agg(DISTINCT a.titulo, ', ' ORDER BY a.titulo) FROM public.alertas a, _fx WHERE a.user_id = dono AND NOT COALESCE(a.lido, false) $$;
-- Compra de R$ 1.000 (500 na entrada, 500 no saldo), com as 100 peças aprovadas.
CREATE FUNCTION pg_temp.compra(p text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_temp.pedido(p, 100), pg_temp.triagem(p, p || '-t', 100, 'total'); RETURN pg_temp.saldo(p); END $$;

-- 1. Aberta segura, resolvida solta ---------------------------------------------------------------------
SELECT is(pg_temp.compra('A'), 'liberada', 'compra completa: o saldo está liberado');
SELECT is(pg_temp.abre('A', 'o1', 1) || ' ' || pg_temp.saldo('A'), 'ok aguardando_gatilho ocorrencia_aberta', 'abriu ocorrência: volta a esperar, com o motivo');
SELECT matches(pg_temp.paga('A'), 'aguardando o gatilho', 'e não se paga');
SELECT is(pg_temp.abre('A', 'o2', 2), 'ok', 'segunda ocorrência na mesma compra');
SELECT is(pg_temp.resolve('A', 'o1', 3, 'reposicao') || ' ' || pg_temp.saldo('A'), 'ok aguardando_gatilho ocorrencia_aberta', 'resolvida a primeira, a segunda ainda segura');
SELECT is(pg_temp.resolve('A', 'o2', 4, 'aceito_sem_ajuste') || ' ' || pg_temp.saldo('A'), 'ok liberada', 'resolvidas as duas: solta, e o motivo sai');
SELECT is(pg_temp.valor('A') || ' ' || pg_temp.valor('A', 1) || ' ' || COALESCE(pg_temp.ajuste('A'), 'sem ajuste'), '500.00 pendente 500.00 pendente sem ajuste', 'sem desconto, nenhum valor muda');
SELECT is((SELECT pg_temp.pedido('B', 100)::text || pg_temp.triagem('B', 'b1', 60, 'total')::text || pg_temp.abre('B', 'b', 1) || pg_temp.resolve('B', 'b', 2, 'reposicao')) || ' ' || pg_temp.saldo('B'), 'truetrueokok aguardando_gatilho compra_incompleta', 'resolver a ocorrência não aprova peça');

-- 2. Fora de ordem -----------------------------------------------------------------------------------------
SELECT is(pg_temp.compra('C') || ' ' || pg_temp.resolve('C', 'c', 5, 'reposicao') || ' ' || pg_temp.abre('C', 'c', 1) || ' ' || pg_temp.saldo('C'), 'liberada ok ok liberada', 'a abertura que chega atrasada não prende');
SELECT is(pg_temp.abre('D', 'd', 1) || ' ' || pg_temp.compra('D'), 'ok aguardando_gatilho ocorrencia_aberta', 'ocorrência antes do pedido: a parcela nasce esperando');
SELECT is(pg_temp.resolve('D', 'd', 2, 'abatimento', '100') || ' ' || pg_temp.saldo('D') || ' ' || pg_temp.valor('D'), 'ok liberada 400.00 pendente', 'e resolve com desconto');

-- 3. O desconto sai da última parcela para a primeira ---------------------------------------------------------
SELECT is(pg_temp.compra('E') || ' ' || pg_temp.abre('E', 'e', 1) || ' ' || pg_temp.resolve('E', 'e', 2, 'abatimento', '650'), 'liberada ok ok', 'desconto de R$ 650, maior que o saldo');
SELECT is(pg_temp.valor('E') || ' ' || pg_temp.valor('E', 1) || ' ' || pg_temp.ajuste('E'), '0.00 cancelado 350.00 pendente 650.00 350.00 0.00', 'o saldo zera e o resto sai da entrada, ainda não paga');
SELECT is(pg_temp.sai('E', 500), 'Este pagamento passa do devido: a compra fechou com menos peças ou com desconto. Nesta conta ainda cabem R$ 350,00', 'nada passa do devido');
SELECT is(pg_temp.compra('F') || ' ' || pg_temp.sai('F', 500) || ' ' || pg_temp.abre('F', 'f', 1) || ' ' || pg_temp.resolve('F', 'f', 2, 'conserto_cobrado', '650') || ' ' || pg_temp.ajuste('F'), 'liberada ok ok ok 650.00 350.00 150.00', 'com a entrada paga, o que não coube fica a recuperar');
SELECT is(pg_temp.recado(), 'Valor a recuperar do fornecedor', 'e o Financeiro é avisado');
SELECT is(pg_temp.compra('G') || ' ' || pg_temp.abre('G', 'g', 1) || ' ' || pg_temp.resolve('G', 'g', 2, 'abatimento') || ' ' || pg_temp.saldo('G'), 'liberada ok ok aguardando_gatilho ocorrencia_sem_valor', 'desconto sem o valor: continua esperando');
SELECT is(pg_temp.recado(), 'Falta o valor do desconto, Valor a recuperar do fornecedor', 'com aviso ao Financeiro');
SELECT is(pg_temp.resolve('G', 'g', 2, 'abatimento', '50') || ' ' || pg_temp.saldo('G') || ' ' || pg_temp.valor('G'), 'ok liberada 450.00 pendente', 'a mesma resolução volta com o valor: desconta e solta');
SELECT is(pg_temp.resolve('G', 'g', 2, 'abatimento', '50') || ' ' || pg_temp.valor('G'), 'ok 450.00 pendente', 'reenviada, não desconta de novo');

-- 4. Reaberta ---------------------------------------------------------------------------------------------------
SELECT is(pg_temp.abre('G', 'g', 3, 0) || ' ' || pg_temp.saldo('G'), 'ok liberada', 'volta com zero peças: não reabre');
SELECT is(pg_temp.abre('G', 'g', 4, 8) || ' ' || pg_temp.saldo('G'), 'ok aguardando_gatilho ocorrencia_aberta', 'volta com peças: reabre e segura');
SELECT is(pg_temp.resolve('G', 'g', 5, 'abatimento', '30') || ' ' || pg_temp.saldo('G') || ' ' || pg_temp.valor('G') || ' ' || pg_temp.ajuste('G'), 'ok liberada 420.00 pendente 80.00 920.00 0.00', 'a segunda resolução soma só a diferença');

SELECT is(pg_temp.compra('Q') || ' ' || pg_temp.abre('Q', 'q', 1) || ' ' || pg_temp.resolve('Q', 'q', 2, 'abatimento') || ' ' || pg_temp.resolve('Q', 'q', 3, 'abatimento', '40') || ' ' || pg_temp.saldo('Q') || ' ' || pg_temp.valor('Q'), 'liberada ok ok ok liberada 460.00 pendente', 'o valor que faltava pode vir numa resolução nova');
SELECT is(pg_temp.resolve('Q', 'q', 2, 'abatimento') || ' ' || pg_temp.saldo('Q'), 'ok liberada', 'e a antiga, atrasada, não prende de novo');

-- 5. Peça devolvida não se paga ------------------------------------------------------------------------------------
SELECT is(pg_temp.compra('H') || ' ' || pg_temp.abre('H', 'h', 1) || ' ' || pg_temp.resolve('H', 'h', 2, 'devolucao') || ' ' || pg_temp.saldo('H'), 'liberada ok ok aguardando_gatilho aguarda_encerramento', 'devolução: espera Compras encerrar, mesmo com 100 aprovadas');
SELECT pg_temp.receber('compra.encerrada', pg_temp.oc('H'), '{"quantidade_total": 100, "quantidade_final": 95, "motivo": "5 devolvidas"}', now() + interval '3 min');
SELECT is(pg_temp.saldo('H') || ' ' || pg_temp.valor('H') || ' ' || pg_temp.ajuste('H'), 'liberada 450.00 pendente 0.00 950.00 0.00', 'encerrada com 95: solta pelo valor certo');
SELECT is(pg_temp.abre('H', 'h2', 4) || ' ' || pg_temp.resolve('H', 'h2', 5, 'devolucao', '20') || ' ' || pg_temp.saldo('H') || ' ' || pg_temp.valor('H'), 'ok ok liberada 430.00 pendente', 'já encerrada: a devolução vem com o valor, desconta e solta');

-- 6. Compra já paga ----------------------------------------------------------------------------------------------------
SELECT is(pg_temp.compra('I') || ' ' || pg_temp.paga('I') || ' ' || pg_temp.abre('I', 'i', 1) || ' ' || pg_temp.saldo('I') || ' ' || pg_temp.valor('I'), 'liberada pagou ok liberada 500.00 pago', 'saldo já pago: não estorna');
SELECT is(pg_temp.recado(), 'Falta o valor do desconto, Ocorrência em compra já paga, Valor a recuperar do fornecedor', 'vira aviso ao Financeiro');

-- 7. Zero peças e frete -----------------------------------------------------------------------------------------------------
SELECT pg_temp.pedido('J', 100);
SELECT is(pg_temp.encerra('J', 100, 0, '{"preco_unitario": 9.2}') || ' ' || pg_temp.ajuste('J') || ' ' || pg_temp.valor('J', 1), 'ok 0.00 0.00 0.00 0.00 cancelado', 'zero peças: nada é devido, nem os R$ 80 de frete');
SELECT is(pg_temp.compra('K') || ' ' || pg_temp.encerra('K', 100, 90, '{"preco_unitario": 9.2}') || ' ' || pg_temp.ajuste('K'), 'liberada ok 0.00 908.00 0.00', '90 de 100: o frete vai inteiro');
SELECT is(pg_temp.pedido('L', 100)::text || ' ' || pg_temp.encerra('L', 100, 90, '{"preco_unitario": 11}'), 'true compra.encerrada com preço maior que o do pedido de pagamento já registrado', 'preço maior que o registrado é recusado');

-- 8. O que é recusado ------------------------------------------------------------------------------------------------------------
SELECT is(pg_temp.compra('M') || ' ' || pg_temp.abre('M', 'm', 1, 5, 'supply'), 'liberada ocorrencia.aberta de origem não aceita: supply', 'só o Estoki abre');
SELECT is(pg_temp.abre('M', 'm', 1) || ' ' || pg_temp.resolve('M', 'm', 2, 'aceito_sem_ajuste', NULL, 'estoki'), 'ok ocorrencia.resolvida de origem não aceita: estoki', 'só o Supply resolve');
SELECT is(pg_temp.saldo('M'), 'aguardando_gatilho ocorrencia_aberta', 'e a resolução recusada não solta');
SELECT is(pg_temp.resolve('M', 'm', 3, 'sumiu'), 'ocorrencia.resolvida com desfecho desconhecido: sumiu', 'desfecho desconhecido');
SELECT is(pg_temp.abre('M', '', 4), 'ocorrencia.aberta sem a compra ou sem a ocorrência', 'sem o número da ocorrência');
SELECT is(pg_temp.resolve('M', 'm', 5, 'reposicao') || ' ' || pg_temp.saldo('M'), 'ok liberada', 'a resolução certa solta');

-- 9. Compra lisa e aprovação ---------------------------------------------------------------------------------------------------------
SELECT pg_temp.pedido('N', 100, 'recebimento_conferido'), pg_temp.receber('recebimento.conferido', pg_temp.oc('N'), '{"com_divergencia": false, "quantidade_recebida": 100}', now(), '{"estoki_recebimento_id": "n1"}');
SELECT is(pg_temp.saldo('N') || ' ' || pg_temp.abre('N', 'n', 1) || ' ' || pg_temp.saldo('N'), 'liberada ok aguardando_gatilho ocorrencia_aberta', 'vale também para a compra lisa');
SELECT is(pg_temp.compra('O'), 'liberada', 'compra com o saldo aprovado');
INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por, status, aprovado_por, aprovado_em) SELECT pg_temp.conta('O', 2), dono, dono, 'aprovado', dono, now() FROM _fx;
SELECT is(pg_temp.abre('O', 'o', 1) || ' ' || pg_temp.resolve('O', 'o', 2, 'reposicao') || ' ' || pg_temp.saldo('O'), 'ok ok liberada', 'ocorrência aberta e resolvida');
SELECT is((SELECT status || ': ' || split_part(motivo_rejeicao, ':', 1) FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.conta('O', 2)), 'rejeitado: Abriu uma ocorrência nesta compra', 'a aprovação dada antes cai, com o motivo');
SELECT is((SELECT has_table_privilege('authenticated', 'public.compras_ajustes', 'INSERT,UPDATE,DELETE')::text || ' ' || has_function_privilege('authenticated', 'private.processa_ocorrencia(uuid)', 'EXECUTE')::text), 'false false', 'ninguém grava o ajuste pela API');
SELECT is((SELECT count(*)::int FROM public.evento_inbox_erros e WHERE e.resolvido_em IS NULL AND e.erro ~ 'tipo_nao_tratado'), 0, 'nenhum aviso ficou sem tratamento');

SELECT * FROM finish();
ROLLBACK;
