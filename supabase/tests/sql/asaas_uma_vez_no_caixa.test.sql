-- ============================================================
-- pgTAP: cobrança recebida no caixa, e o mesmo dinheiro uma vez só (migration 20261229190600)
--   psql "$DATABASE_URL" -f supabase/tests/sql/asaas_uma_vez_no_caixa.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(43);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS ana, gen_random_uuid() AS dora, gen_random_uuid() AS otto, gen_random_uuid() AS empresa, gen_random_uuid() AS semconta,
  gen_random_uuid() AS asaas, gen_random_uuid() AS itau, gen_random_uuid() AS forn, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT 'ana' AS nome, ana AS id FROM _fx UNION ALL SELECT 'dora', dora FROM _fx UNION ALL SELECT 'otto', otto FROM _fx;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, otto, '_t pix', '11444777000161' FROM _fx UNION ALL SELECT semconta, otto, '_t sem conta', '22555888000172' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, e, 'financeiro', true FROM _p p, _fx, LATERAL unnest(ARRAY[empresa, semconta]) e ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT ana, 'analista_financeiro' FROM _fx UNION ALL SELECT dora, 'diretora_financeira' FROM _fx;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, nome, agencia, conta, tipo_conta, saldo_atual)
SELECT asaas, empresa, 'Asaas', '461', '_t Asaas', '1', '1', 'corrente', 10000 FROM _fx UNION ALL SELECT itau, empresa, 'Itaú', '341', '_t Itaú', '1', '2', 'corrente', 500 FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT forn, '_t Fornecedor', '20000001000199', empresa FROM _fx;
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT id::text FROM _p WHERE nome = p_quem), ''); v_role text := CASE p_quem WHEN 'servidor' THEN 'service_role' ELSE 'authenticated' END;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_role, true),
          set_config('request.jwt.claims', jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role)::text, true);
  RAISE NOTICE 'PRE claims=% uid=%', current_setting('request.jwt.claims',true), coalesce(auth.uid()::text,'NULO');
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM; RAISE NOTICE 'DBG quem=% sql=% erro=%', p_quem, p_sql, SQLERRM;
END $$;
CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid(), n serial);
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p $$;
CREATE FUNCTION pg_temp.conta(p text, p_valor numeric, p_empresa uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$ DECLARE c _c%ROWTYPE; BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING * INTO c;
  INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, fornecedor_nome, user_id, numero_documento)
  SELECT c.id, '_t ' || p, p_valor, DATE '2031-01-01' + 30 * c.n, 'pendente', COALESCE(p_empresa, empresa), CASE WHEN p_empresa IS NULL THEN forn END, '_t Fornecedor ' || c.n, otto, p FROM _fx; END $$;
CREATE FUNCTION pg_temp.pix(p text, p_valor numeric, p_status text DEFAULT 'PENDING') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('servidor', format('INSERT INTO public.asaas_transfers (asaas_id, idempotency_key, conta_pagar_id, empresa_id, valor, status, user_id, chave_pix, tipo_chave) SELECT %1$L, %1$L, id, empresa_id, %2$s, %3$L, %4$L, ''x'', ''EVP'' FROM public.contas_pagar WHERE id = %5$L RETURNING ''ok''',
    p || p_valor, p_valor, p_status, (SELECT dora FROM _fx), pg_temp.id(p))) $$;
CREATE FUNCTION pg_temp.banco(p text, p_status text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('servidor', format('UPDATE public.asaas_transfers SET status = %L WHERE idempotency_key = %L RETURNING status', p_status, p)) $$;
CREATE FUNCTION pg_temp.situacao(p text) RETURNS text LANGUAGE sql AS $$ SELECT status || ' ' || COALESCE(valor_pago, 0)::numeric(12, 2) FROM public.contas_pagar WHERE id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.caixa(p text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(m.tipo || ' ' || m.valor::numeric(12, 2) || ' ' || m.origem, ', ' ORDER BY m.tipo DESC, m.valor), 'nada')
    FROM public.movimentacoes m WHERE m.conta_pagar_id = pg_temp.id($1) OR m.conta_pagar_desfeita_id = pg_temp.id($1)
      OR m.estorno_de IN (SELECT x.id FROM public.movimentacoes x WHERE x.conta_pagar_desfeita_id = pg_temp.id($1)) $$;
CREATE FUNCTION pg_temp.saldo() RETURNS text LANGUAGE sql AS $$ SELECT string_agg(b.saldo_atual::numeric(12, 2)::text, ' ' ORDER BY b.nome) FROM public.contas_bancarias b, _fx WHERE b.id IN (asaas, itau) $$;

CREATE FUNCTION pg_temp.apr(p text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.api('otto', format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por, status) SELECT %1$L, %2$L, %2$L, ''pendente'' RETURNING ''pediu''', pg_temp.id(p), (SELECT otto FROM _fx)))
  || ' ' || COALESCE(pg_temp.api('dora', format('SELECT public.aprovar_solicitacao_pagamento(id) ->> ''status'' FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = %L AND status = ''pendente''', pg_temp.id(p))), 'nulo') $$;
CREATE TEMP TABLE _l (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
-- Uma linha do extrato, como a importação grava.
CREATE FUNCTION pg_temp.linha(p text, p_valor numeric, p_banco text DEFAULT 'asaas', p_dias int DEFAULT 0) RETURNS text LANGUAGE plpgsql AS $$ DECLARE v uuid; BEGIN
  INSERT INTO _l (nome) VALUES (p) RETURNING id INTO v;
  INSERT INTO public.transacoes_bancarias (id, conta_bancaria_id, data, descricao, valor, tipo, conciliada, status)
  SELECT v, CASE p_banco WHEN 'asaas' THEN asaas ELSE itau END, hoje - p_dias, '_t ' || p, p_valor, CASE WHEN p_valor < 0 THEN 'debito' ELSE 'credito' END, false, 'pendente' FROM _fx;
  RETURN (SELECT CASE WHEN conciliada THEN 'ligada' ELSE 'solta' END FROM public.transacoes_bancarias WHERE id = v); END $$;
CREATE FUNCTION pg_temp.solta(p text) RETURNS text LANGUAGE sql AS $$ SELECT CASE WHEN conciliada THEN 'ligada' ELSE 'solta' END FROM public.transacoes_bancarias t JOIN _l l ON l.id = t.id WHERE l.nome = p $$;
CREATE FUNCTION pg_temp.concilia(p_linha text, p text, p_receber boolean DEFAULT false) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(NULLIF(pg_temp.api('servidor', format('SELECT public.confirmar_conciliacao_manual(%L, %L, %L::uuid, %L::uuid, 0::numeric)::text', (SELECT id FROM _l WHERE nome = p_linha), (SELECT otto FROM _fx),
    CASE WHEN NOT p_receber THEN pg_temp.id(p) END, CASE WHEN p_receber THEN pg_temp.id(p) END)), ''), 'ok') $$;
CREATE FUNCTION pg_temp.solta_linha(p_linha text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(NULLIF(pg_temp.api('servidor', format('SELECT public.desfazer_conciliacao_manual(%L, %L)::text', (SELECT id FROM _l WHERE nome = p_linha), (SELECT otto FROM _fx))), ''), 'ok') $$;
CREATE FUNCTION pg_temp.avisos(p text) RETURNS text LANGUAGE sql AS $$ SELECT COALESCE(string_agg(DISTINCT a.titulo, ', ' ORDER BY a.titulo), 'nenhum') FROM public.alertas a, _fx WHERE a.user_id = otto AND a.entidade_id::text = pg_temp.id(p)::text $$;
-- Conta a receber com uma cobrança do Asaas.
CREATE FUNCTION pg_temp.cobra(p text, p_valor numeric, p_liquido numeric DEFAULT NULL, p_empresa uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$ DECLARE c _c%ROWTYPE; BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING * INTO c;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', (SELECT otto FROM _fx), 'role', 'authenticated')::text, true);   -- a conta nasce por uma pessoa
  INSERT INTO public.contas_receber (id, descricao, valor, data_vencimento, status, empresa_id, cliente_nome, user_id) SELECT c.id, '_t ' || p, p_valor, hoje, 'pendente', COALESCE(p_empresa, empresa), '_t Cliente', otto FROM _fx;
  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO public.asaas_payments (empresa_id, asaas_id, conta_receber_id, tipo, valor, valor_liquido, data_vencimento, status, descricao) SELECT COALESCE(p_empresa, empresa), 'pay_' || c.id, c.id, 'boleto', p_valor, p_liquido, hoje, 'PENDING', '_t ' || p FROM _fx; END $$;
CREATE FUNCTION pg_temp.cobranca(p text, p_status text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.api('servidor', format('UPDATE public.asaas_payments SET status = %L WHERE conta_receber_id = %L RETURNING status', p_status, pg_temp.id(p))) $$;
CREATE FUNCTION pg_temp.recebida(p text) RETURNS text LANGUAGE sql AS $$ SELECT status || ' ' || COALESCE(valor_recebido, 0)::numeric(12, 2) || ' ' || CASE WHEN data_recebimento IS NULL THEN 'sem data' ELSE 'com data' END FROM public.contas_receber WHERE id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.entrou(p text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(m.tipo || ' ' || m.valor::numeric(12, 2) || ' ' || m.origem, ', ' ORDER BY m.tipo, m.valor DESC), 'nada') FROM public.movimentacoes m
   WHERE m.deleted_at IS NULL AND (m.descricao LIKE '%_t ' || $1 OR m.conta_receber_id = pg_temp.id($1)) $$;

-- 1. Cobrança recebida ---------------------------------------------------------------------------------------------
SELECT pg_temp.cobra('ra', 1000, 998.01);
SELECT is(pg_temp.cobranca('ra', 'CONFIRMED') || ' ' || pg_temp.entrou('ra'), 'CONFIRMED nada', 'confirmada e ainda não creditada: o dinheiro não chegou');
SELECT is(pg_temp.cobranca('ra', 'RECEIVED') || ' ' || pg_temp.recebida('ra'), 'RECEIVED pago 1000.00 com data', 'creditada: a conta a receber fica paga');
SELECT is(pg_temp.entrou('ra') || ' | ' || pg_temp.saldo(), 'entrada 1000.00 asaas, saida 1.99 asaas | 10998.01 500.00', 'entra o valor cheio, com a tarifa ao lado');
SELECT is(pg_temp.cobranca('ra', 'RECEIVED') || ' ' || pg_temp.saldo(), 'RECEIVED 10998.01 500.00', 'o aviso repetido não lança de novo');
SELECT is(pg_temp.cobranca('ra', 'REFUNDED') || ' ' || pg_temp.recebida('ra') || ' ' || pg_temp.saldo(), 'REFUNDED pendente 0.00 sem data 9998.01 500.00', 'devolvida: sai do caixa, e a conta reabre');
SELECT is(pg_temp.avisos('ra'), 'Cobrança devolvida', 'com aviso ao Financeiro');
SELECT is(pg_temp.cobranca('ra', 'RECEIVED') || ' ' || pg_temp.recebida('ra') || ' ' || pg_temp.saldo(), 'RECEIVED pago 1000.00 com data 10998.01 500.00', 'creditada de novo: entra de novo, com uma tarifa só');
SELECT pg_temp.cobra('rb', 300);
SELECT is(pg_temp.cobranca('rb', 'CONFIRMED'), 'CONFIRMED', 'cartão confirmado');
UPDATE public.contas_receber SET status = 'pago', valor_recebido = 300, data_recebimento = CURRENT_DATE WHERE id = pg_temp.id('rb');
SELECT is(pg_temp.cobranca('rb', 'CHARGEBACK') || ' ' || pg_temp.recebida('rb') || ' ' || pg_temp.entrou('rb'), 'CHARGEBACK pendente 0.00 sem data nada', 'e contestado antes do crédito: a conta reabre, sem mexer no caixa');
SELECT pg_temp.cobra('rc', 40, NULL, (SELECT semconta FROM _fx));
SELECT is(pg_temp.cobranca('rc', 'RECEIVED') || ' ' || pg_temp.recebida('rc') || ' ' || pg_temp.entrou('rc') || ' ' || pg_temp.saldo(), 'RECEIVED pago 40.00 com data entrada 40.00 asaas 10998.01 500.00', 'empresa sem conta Asaas cadastrada: entra sem mexer em saldo');
INSERT INTO _c (nome) VALUES ('rd');
INSERT INTO public.asaas_payments (empresa_id, asaas_id, tipo, valor, data_vencimento, status, descricao) SELECT empresa, 'pay_orfa', 'pix', 25, hoje, 'RECEIVED', '_t rd' FROM _fx;
SELECT is(pg_temp.entrou('rd') || ' ' || pg_temp.saldo(), 'entrada 25.00 asaas 11023.01 500.00', 'recebimento sem conta a receber também entra');

-- 2. Recebido à mão antes do aviso ------------------------------------------------------------------------------------
SELECT pg_temp.cobra('re', 200);
INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, conta_receber_id, origem) SELECT empresa, itau, 'entrada', 200, now(), 'à mão', pg_temp.id('re'), 'manual' FROM _fx;
SELECT is(pg_temp.recebida('re') || ' ' || pg_temp.cobranca('re', 'RECEIVED') || ' ' || pg_temp.entrou('re') || ' ' || pg_temp.avisos('re'), 'pago 200.00 com data RECEIVED entrada 200.00 manual Recebimento pode estar em dobro', 'já recebida à mão: não lança de novo e avisa');
UPDATE public.movimentacoes SET deleted_at = now() WHERE conta_receber_id = pg_temp.id('re');
SELECT is(pg_temp.entrou('re') || ' ' || pg_temp.recebida('re'), 'entrada 200.00 asaas pago 200.00 com data', 'tirado o lançamento à mão, o do Asaas entra sozinho');

-- 3. Extrato DEPOIS do aviso do banco -----------------------------------------------------------------------------------
SELECT pg_temp.conta('pa', 1000), pg_temp.apr('pa'), pg_temp.pix('pa', 500), pg_temp.banco('pa500', 'DONE');
SELECT is(pg_temp.situacao('pa') || ' ' || pg_temp.linha('pa1', -500), 'parcial 500.00 ligada', 'metade por PIX: a linha do extrato se liga sozinha');
SELECT is(pg_temp.concilia('pa1', 'pa') || ' ' || pg_temp.situacao('pa') || ' ' || pg_temp.caixa('pa'), 'ok parcial 500.00 saida 500.00 pix', 'conciliar a mesma linha não lança de novo, e a conta não fecha com metade');
SELECT pg_temp.conta('pb', 500), pg_temp.apr('pb');
SELECT is(pg_temp.concilia('pa1', 'pb') || ' ' || pg_temp.caixa('pb'), 'Esta linha do extrato já foi conciliada nada', 'nem serve para pagar outra conta');
SELECT is(pg_temp.linha('ra1', 1000) || ' ' || pg_temp.linha('ra2', -1.99) || ' ' || pg_temp.linha('ra3', 1000), 'ligada ligada ligada', 'cobrança, tarifa e a primeira entrada devolvida acham as linhas delas');
SELECT is(pg_temp.linha('ra4', -1000) || ' ' || pg_temp.linha('ra5', 1000), 'ligada solta', 'a devolução também; uma linha a mais fica para uma pessoa');

-- 3b. O gatilho do extrato roda de verdade, pelo banco ----------------------------------------------------------------------
-- O INSERT e a UPDATE abaixo passam pelo gatilho, nao pela API. Se ele chamasse uma funcao de gatilho por
-- PERFORM, nada se ligaria e a linha ficaria "solta" -- o teste acusaria.
CREATE TEMP TABLE _g AS SELECT gen_random_uuid() AS trx, gen_random_uuid() AS mov;
-- Extrato JA importado, sem lancamento ligado: o lancamento de entrada que chega depois se liga a ele.
INSERT INTO public.transacoes_bancarias (id, conta_bancaria_id, data, descricao, valor, tipo, conciliada, status)
SELECT _g.trx, asaas, hoje, '_t extrato antes do lancamento', 45.45, 'credito', false, 'pendente' FROM _g, _fx;
INSERT INTO public.movimentacoes (id, empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, origem, ref_origem)
SELECT _g.mov, empresa, asaas, 'entrada', 45.45, hoje, '_t lancamento depois do extrato', 'teste', 'pix:' || gen_random_uuid() FROM _g, _fx;
SELECT is((SELECT COUNT(*)::int FROM public.movimentacoes m, _g WHERE m.id = _g.mov AND m.transacao_bancaria_id = _g.trx), 1,
  'lancamento que chega depois se liga ao extrato ja importado (gatilho de movimentacoes)');
SELECT is((SELECT COUNT(*)::int FROM public.transacoes_bancarias t, _g WHERE t.id = _g.trx AND t.conciliada), 1,
  'e a linha do extrato fica conciliada com ele');
-- Pagamento por PIX JA lancado dentro da conta, sem extrato: a linha que chega depois se liga a ele.
SELECT pg_temp.conta('px', 55.55), pg_temp.apr('px'), pg_temp.pix('px', 55.55), pg_temp.banco('px55.55', 'DONE');
INSERT INTO public.transacoes_bancarias (conta_bancaria_id, data, descricao, valor, tipo, conciliada, status)
SELECT asaas, hoje, '_t extrato do pagamento por pix', -55.55, 'debito', false, 'pendente' FROM _fx;
SELECT is((SELECT COUNT(*)::int FROM public.movimentacoes m WHERE m.conta_pagar_id = pg_temp.id('px') AND m.transacao_bancaria_id IS NOT NULL), 1,
  'extrato que chega depois se liga ao pagamento ja lancado (gatilho de transacoes_bancarias)');

-- 4. Extrato ANTES do aviso do banco ------------------------------------------------------------------------------------------
SELECT pg_temp.conta('pc', 120), pg_temp.apr('pc'), pg_temp.pix('pc', 120);
SELECT is(pg_temp.linha('pc1', -120) || ' ' || pg_temp.banco('pc120', 'DONE') || ' ' || pg_temp.solta('pc1') || ' ' || pg_temp.caixa('pc'), 'solta DONE ligada saida 120.00 pix', 'linha importada antes: a confirmação a encontra');
SELECT pg_temp.conta('pd', 130), pg_temp.apr('pd'), pg_temp.pix('pd', 130), pg_temp.linha('pd1', -130);
SELECT is(pg_temp.concilia('pd1', 'pd') || ' ' || pg_temp.situacao('pd') || ' ' || pg_temp.caixa('pd'), 'ok pago 130.00 saida 130.00 conciliacao', 'conciliada com o PIX a caminho: paga a conta');
SELECT is(pg_temp.banco('pd130', 'DONE') || ' ' || pg_temp.situacao('pd') || ' ' || pg_temp.caixa('pd') || ' ' || pg_temp.avisos('pd'), 'DONE pago 130.00 saida 130.00 conciliacao nenhum', 'a confirmação reconhece a mesma saída: nada em dobro, sem alarme falso');
SELECT is(private.ja_saiu(pg_temp.id('pd'), 130)::numeric(12, 2), 130.00, 'e o que saiu da conta é um pagamento só');
SELECT is(pg_temp.solta_linha('pd1') || ' ' || pg_temp.caixa('pd') || ' ' || pg_temp.situacao('pd') || ' ' || pg_temp.solta('pd1'), 'ok saida 130.00 pix pago 130.00 solta', 'desfazer a conciliação não apaga o que o banco confirmou');
SELECT is(pg_temp.concilia('pd1', 'pd') || ' ' || pg_temp.caixa('pd') || ' ' || pg_temp.solta('pd1'), 'ok saida 130.00 pix ligada', 'conciliar de novo só liga os dois');
SELECT pg_temp.cobra('rf', 610), pg_temp.linha('rf1', 610);
SELECT is(pg_temp.concilia('rf1', 'rf', true) || ' ' || pg_temp.cobranca('rf', 'RECEIVED') || ' ' || pg_temp.entrou('rf') || ' ' || pg_temp.avisos('rf'), 'ok RECEIVED entrada 610.00 conciliacao nenhum', 'cobrança conciliada antes do aviso: uma entrada só');

-- 5. Dinheiro de outro banco é outro dinheiro ----------------------------------------------------------------------------------------
SELECT pg_temp.conta('pe', 900), pg_temp.apr('pe'), pg_temp.pix('pe', 400), pg_temp.banco('pe400', 'DONE');
SELECT is(pg_temp.linha('pe1', -500, 'itau') || ' ' || pg_temp.concilia('pe1', 'pe') || ' ' || pg_temp.situacao('pe') || ' ' || pg_temp.caixa('pe'), 'solta ok pago 900.00 saida 400.00 pix, saida 500.00 conciliacao', 'a outra parte saiu do Itaú: são duas saídas');
SELECT pg_temp.conta('pf', 140), pg_temp.apr('pf'), pg_temp.pix('pf', 140), pg_temp.linha('pf1', -140, 'itau');
SELECT is(pg_temp.concilia('pf1', 'pf') || ' ' || pg_temp.banco('pf140', 'DONE') || ' ' || pg_temp.caixa('pf') || ' ' || pg_temp.avisos('pf'), 'ok DONE saida 140.00 conciliacao Pagamento pode estar em dobro', 'paga pelo Itaú e também por PIX: não junta, avisa');
CREATE FUNCTION pg_temp.vivo(p text) RETURNS text LANGUAGE sql AS $$ SELECT string_agg(m.valor::numeric(12, 2) || ' ' || m.origem, ', ') FROM public.movimentacoes m WHERE m.conta_pagar_id = pg_temp.id($1) AND m.deleted_at IS NULL $$;
SELECT is(pg_temp.solta_linha('pf1') || ' ' || pg_temp.vivo('pf') || ' ' || pg_temp.situacao('pf'), 'ok 140.00 pix pago 140.00', 'desfeita a conciliação errada, o PIX entra sozinho');
SELECT is(pg_temp.linha('pa2', -500, 'asaas', 9), 'solta', 'linha de mais de cinco dias não se liga sozinha');

-- 6. À mão, com PIX na conta -----------------------------------------------------------------------------------------------------------
SELECT pg_temp.conta('pg', 60), pg_temp.apr('pg'), pg_temp.pix('pg', 60);
SELECT matches(pg_temp.api('ana', format('UPDATE public.contas_pagar SET valor_pago = 60, status = ''pago'' WHERE id = %L RETURNING status', pg_temp.id('pg'))), 'Há um PIX a caminho para esta conta', 'com PIX a caminho, ninguém registra à mão');
SELECT is(pg_temp.situacao('pg') || ' ' || pg_temp.banco('pg60', 'DONE') || ' ' || pg_temp.situacao('pg'), 'pendente 0.00 DONE pago 60.00', 'e a confirmação paga a conta');
SELECT pg_temp.conta('ph', 90), pg_temp.apr('ph');
INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, conta_pagar_id, origem) SELECT empresa, itau, 'saida', 30, now(), '_t ph', pg_temp.id('ph'), 'teste' FROM _fx;
SELECT is(pg_temp.pix('ph', 60) || ' ' || (private.impedimento_desfazer((SELECT id FROM public.movimentacoes WHERE conta_pagar_id = pg_temp.id('ph'))) ->> 'codigo'), 'ok nao_manual', 'antes do PIX, só a regra comum');
SELECT is(private.impedimento_desfazer((SELECT id FROM public.movimentacoes WHERE conta_pagar_id = pg_temp.id('ph'))) ->> 'codigo', 'pix_enviado', 'com PIX a caminho, o lançamento à mão não se desfaz');
SELECT is(pg_temp.banco('ph60', 'DONE'), 'DONE', 'confirmado');
SELECT is(private.impedimento_desfazer((SELECT id FROM public.movimentacoes WHERE conta_pagar_id = pg_temp.id('ph') AND origem = 'teste')) ->> 'codigo', 'nao_manual', 'o PIX não prende mais os outros lançamentos');

-- 7. Ninguém escreve por fora ---------------------------------------------------------------------------------------------------------------
SELECT is(pg_temp.api('servidor', format('UPDATE public.movimentacoes SET valor = 1 WHERE conta_receber_id = %L RETURNING ''mudou''', pg_temp.id('ra'))), 'Lançamento confirmado pelo Asaas não muda nem se exclui', 'cobrança recebida não muda, nem pelo servidor');
SELECT is(pg_temp.api('otto', format('INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, descricao, ref_origem) VALUES (%L, ''entrada'', 1, now(), ''_t'', ''cobranca:%s'') RETURNING ''entrou''', (SELECT empresa FROM _fx), gen_random_uuid())), 'Este lançamento nasce com a confirmação do Asaas', 'nem se forja');
SELECT is(pg_temp.api('otto', format('INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, descricao, transacao_bancaria_id) VALUES (%L, ''entrada'', 1, now(), ''_t'', %L) RETURNING ''entrou''', (SELECT empresa FROM _fx), (SELECT id FROM _l WHERE nome = 'ra5'))), 'Este lançamento nasce com a confirmação do Asaas', 'nem se liga ao extrato à mão');
SELECT is((SELECT count(*)::int FROM (SELECT m.transacao_bancaria_id FROM public.movimentacoes m WHERE m.transacao_bancaria_id IS NOT NULL GROUP BY 1 HAVING count(*) > 1) x), 0, 'cada linha do extrato tem um lançamento só');
SELECT is((SELECT count(*)::int FROM pg_proc p WHERE p.pronamespace = 'private'::regnamespace AND p.proname IN ('extrato_ja_lancou', 'liga_ao_extrato', 'extrato_encontra_lancamento', 'conta_asaas', 'cobranca_entra_no_caixa', 'e_conta_asaas', 'lancado_pelo_asaas', 'tenta_de_novo_no_caixa')
  AND has_function_privilege('authenticated', p.oid, 'EXECUTE')), 0, 'as funções novas não se chamam pela API');

SELECT * FROM finish();
ROLLBACK;
