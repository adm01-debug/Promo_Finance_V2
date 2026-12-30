-- ============================================================
-- pgTAP: desfazer pagamento manual (migration 20261229170300, parte A)
--   psql "$DATABASE_URL" -f supabase/tests/sql/desfazer_pagamento.test.sql
-- Tudo com o papel da API. Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(53);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS colega, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
  gen_random_uuid() AS estranho, gen_random_uuid() AS leitor, gen_random_uuid() AS empresa, gen_random_uuid() AS outra, gen_random_uuid() AS banco, gen_random_uuid() AS cat;
INSERT INTO auth.users (id, email) SELECT u, u || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (colega), (analista), (diretora), (estranho), (leitor)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, lanca, '_t desfazer', '11444777000161' FROM _fx UNION ALL SELECT outra, estranho, '_t outra', '11222333000181' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, e, r::public.app_role, true FROM _fx, LATERAL (VALUES (lanca, empresa, 'financeiro'), (colega, empresa, 'financeiro'), (analista, empresa, 'financeiro'), (diretora, empresa, 'financeiro'), (leitor, empresa, 'visualizador'), (estranho, outra, 'financeiro')) v(u, e, r)
ON CONFLICT (user_id, empresa_id) DO UPDATE SET role = EXCLUDED.role, ativo = true;
DELETE FROM public.user_roles WHERE user_id IN (SELECT u FROM _fx, LATERAL (VALUES (lanca), (colega), (analista), (diretora), (estranho), (leitor)) v(u));
INSERT INTO public.user_roles (user_id, role, is_active) SELECT u, r::public.app_role, true
  FROM _fx, LATERAL (VALUES (lanca, 'financeiro'), (colega, 'financeiro'), (analista, 'financeiro'), (diretora, 'financeiro'), (estranho, 'financeiro'), (leitor, 'visualizador')) v(u, r);
UPDATE public.user_empresas SET ativo = false WHERE user_id = (SELECT estranho FROM _fx) AND empresa_id <> (SELECT outra FROM _fx);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, agencia, conta, saldo_atual) SELECT banco, empresa, '_t', '000', '1', '1', 10000 FROM _fx;
-- Um comando como a API executa. Devolve "ok <linhas>" ou a mensagem da recusa.
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_uid  text := CASE p_quem WHEN 'servico' THEN '' ELSE (SELECT to_jsonb(f) ->> p_quem FROM _fx f) END;
  v_role text := CASE p_quem WHEN 'servico' THEN 'service_role' ELSE 'authenticated' END;
  v_n int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_role, true),
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok ' || v_n;
EXCEPTION WHEN OTHERS THEN
  RETURN SQLERRM;
END $$;


CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p $$;
CREATE TEMP TABLE _v (j jsonb); GRANT ALL ON _v TO authenticated;
CREATE FUNCTION pg_temp.valor(p_quem text, p_sql text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN
  DELETE FROM _v; r := pg_temp.api(p_quem, 'INSERT INTO _v SELECT to_jsonb(' || p_sql || ')');
  RETURN CASE WHEN r = 'ok 1' THEN (SELECT j FROM _v) ELSE to_jsonb(r) END;
END $$;
-- Conta aprovada e paga pela tela: comprovante, depois o registro do pagamento.
CREATE FUNCTION pg_temp.conta(p text, p_valor numeric, p_venc date) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v uuid; s uuid; BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING id INTO v;
  PERFORM pg_temp.api('lanca', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_nome, numero_documento) VALUES (%L, %L, %s, %L, ''pendente'', %L, %L, %L)', v, '_t ' || p, p_valor, p_venc, (SELECT empresa FROM _fx), '_t F ' || p, p));
  PERFORM pg_temp.aprova(p);
END $$;
CREATE FUNCTION pg_temp.aprova(p text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('lanca', format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por) SELECT %L, %L, %L', pg_temp.id(p), lanca, lanca))
      || pg_temp.api('diretora', format('SELECT public.aprovar_solicitacao_pagamento((SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = %L AND status = ''pendente''))', pg_temp.id(p))) FROM _fx $$;
CREATE FUNCTION pg_temp.comprovante(p text, p_seg int DEFAULT 0) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v text := '_t/' || gen_random_uuid() || '.pdf'; BEGIN
  INSERT INTO storage.objects (bucket_id, name) VALUES ('financeiro', v);
  INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, nome_arquivo, url, storage_path, finalidade, created_at, user_id)
  SELECT 'contas_pagar', pg_temp.id(p), empresa, 'c.pdf', v, v, 'comprovante_pagamento', now() + make_interval(secs => p_seg), lanca FROM _fx;
END $$;
CREATE FUNCTION pg_temp.paga(p text, p_valor numeric, p_quem text DEFAULT 'colega', p_dia date DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN pg_temp.api(p_quem, format('SELECT public.registrar_pagamento_titulo(%L, %s, %L, %L)', pg_temp.id(p), p_valor, p_dia, (SELECT banco FROM _fx)));
END $$;
CREATE FUNCTION pg_temp.mov(p text) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM public.movimentacoes WHERE (conta_pagar_id = pg_temp.id(p) OR conta_pagar_desfeita_id = pg_temp.id(p)) AND tipo = 'saida' ORDER BY created_at DESC, valor LIMIT 1 $$;
CREATE FUNCTION pg_temp.pede(p_quem text, p text, p_motivo text DEFAULT 'valor digitado errado') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.pedir_desfazer_pagamento(%L, %L)', pg_temp.mov(p), p_motivo)) $$;
CREATE FUNCTION pg_temp.decide(p_quem text, p text, p_sim boolean DEFAULT true, p_motivo text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.decidir_desfazer_pagamento(%L, %L, %L)', (SELECT id FROM public.pagamentos_desfeitos WHERE conta_pagar_id = pg_temp.id(p) ORDER BY (status = 'pendente') DESC, pedido_em DESC LIMIT 1), p_sim, p_motivo)) $$;
CREATE FUNCTION pg_temp.conta_agora(p text) RETURNS text LANGUAGE sql AS $$
  SELECT status || ' ' || COALESCE(valor_pago, 0)::numeric(12,2) || ' ' || COALESCE((data_pagamento IS NOT NULL)::text, '-') FROM public.contas_pagar WHERE id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.saldo() RETURNS numeric LANGUAGE sql AS $$ SELECT b.saldo_atual FROM public.contas_bancarias b, _fx f WHERE b.id = f.banco $$;

-- 1. O caminho inteiro ------------------------------------------------------------------------
SELECT pg_temp.conta('a', 1000, '2031-01-10'), pg_temp.comprovante('a');
SELECT is(pg_temp.paga('a', 1000), 'ok 1', 'o colega registra o pagamento');
SELECT is(pg_temp.conta_agora('a') || ' ' || pg_temp.saldo(), 'pago 1000.00 true 9000', 'conta paga e saldo do banco menor');
SELECT is(pg_temp.valor('lanca', format('public.pagamentos_da_conta(%L)', pg_temp.id('a'))) #> '{0,impedimento}', 'null'::jsonb, 'nada impede desfazer');
SELECT is(pg_temp.pede('estranho', 'a'), 'Pagamento não encontrado', 'outra empresa não pede');
SELECT is(pg_temp.pede('leitor', 'a'), 'Pagamento não encontrado', 'quem só visualiza não pede');
SELECT is(pg_temp.pede('lanca', 'a', 'erro'), 'Escreva o motivo', 'motivo é obrigatório');
SELECT is(pg_temp.pede('lanca', 'a'), 'ok 1', 'o financeiro pede para desfazer');
SELECT is(pg_temp.pede('colega', 'a'), 'Já existe um pedido para desfazer este pagamento', 'um pedido por pagamento');
SELECT is(pg_temp.conta_agora('a'), 'pago 1000.00 true', 'só o pedido não muda a conta');
SELECT is(pg_temp.decide('lanca', 'a'), 'Quem pediu não confirma', 'quem pediu não confirma');
SELECT is(pg_temp.decide('colega', 'a'), 'Quem registrou o pagamento não confirma', 'quem registrou não confirma');
SELECT is(pg_temp.decide('estranho', 'a'), 'Pedido não encontrado', 'outra empresa não confirma');
SELECT is(pg_temp.decide('leitor', 'a'), 'alcada_insuficiente', 'quem não tem alçada não confirma');
SELECT is(pg_temp.decide('analista', 'a'), 'ok 1', 'o analista confirma');
SELECT is(pg_temp.conta_agora('a') || ' ' || pg_temp.saldo(), 'pendente 0.00 false 10000', 'conta em aberto e saldo do banco de volta');
SELECT is((SELECT jsonb_agg(jsonb_build_object('t', m.tipo, 'v', m.valor, 'd', m.data_movimentacao = o.data_movimentacao, 'l', m.estorno_de = o.id, 'x', m.deleted_at) ORDER BY m.tipo)
             FROM public.movimentacoes o JOIN public.movimentacoes m ON m.id = o.id OR m.estorno_de = o.id WHERE o.id = pg_temp.mov('a')),
          '[{"t": "entrada", "v": 1000, "d": true, "l": true, "x": null}, {"t": "saida", "v": 1000, "d": true, "l": null, "x": null}]'::jsonb, 'os dois lançamentos ficam, ligados e na mesma data');
SELECT is(pg_temp.valor('lanca', format('public.pagamentos_da_conta(%L)', pg_temp.id('a'))) #>> '{0,contrario,valor}', '1000', 'e a tela recebe o par');
SELECT is(pg_temp.valor('lanca', format('public.pagamentos_da_conta(%L)', pg_temp.id('a'))) #>> '{0,pedido,status}', 'confirmado', 'com o pedido e a decisão');
SELECT is((SELECT row(total_entradas, total_saidas)::text FROM public.obter_totais_movimentacoes((now() - interval '1 day')::date, (now() + interval '1 day')::date, NULL, NULL)
            ), (SELECT row(COALESCE(sum(valor) FILTER (WHERE tipo = 'entrada'), 0), COALESCE(sum(valor) FILTER (WHERE tipo = 'saida'), 0))::text FROM public.movimentacoes
                 WHERE deleted_at IS NULL AND origem IS DISTINCT FROM 'transferencia' AND estorno_de IS NULL AND conta_pagar_desfeita_id IS NULL
                   AND data_movimentacao BETWEEN (now() - interval '1 day')::date AND (now() + interval '1 day')::date), 'o par não infla entradas nem saídas');
SELECT is((SELECT count(*)::int FROM public.vw_fluxo_caixa_diario v, _fx WHERE v.empresa_id = empresa), 0, 'nem o fluxo de caixa');

-- 2. Depois de desfeito ------------------------------------------------------------------------------
SELECT is(pg_temp.decide('diretora', 'a'), 'Este pedido já foi decidido', 'não se desfaz duas vezes');
SELECT is(pg_temp.pede('lanca', 'a'), 'Este pagamento já foi desfeito.', 'nem com outro pedido');
SELECT matches(pg_temp.paga('a', 1000), 'só fecha com comprovante', 'pagar de novo pede comprovante novo');
SELECT pg_temp.comprovante('a', 1);
SELECT is(pg_temp.paga('a', 1000), 'Pagamento a fornecedor exige aprovação na alçada', 'e nova aprovação');
SELECT pg_temp.aprova('a');
SELECT is(pg_temp.paga('a', 1000), 'ok 1', 'com os dois, paga');
SELECT is(pg_temp.api('lanca', format('DELETE FROM public.movimentacoes WHERE estorno_de IS NOT NULL')), 'Pagamento desfeito não se altera', 'o lançamento contrário não se apaga');
SELECT is(pg_temp.api('servico', format('UPDATE public.movimentacoes SET valor = 1 WHERE conta_pagar_desfeita_id = %L', pg_temp.id('a'))), 'Pagamento desfeito não se altera', 'nem o desfeito se altera, nem pela chave de serviço');
SELECT is(pg_temp.api('lanca', format('UPDATE public.movimentacoes SET created_by = %L WHERE conta_pagar_id = %L', (SELECT lanca FROM _fx), pg_temp.id('a'))), 'Quem registrou o lançamento não muda', 'ninguém troca quem registrou');
SELECT is(pg_temp.api('lanca', format('INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, origem, estorno_de) SELECT empresa, ''entrada'', 1, now(), ''estorno'', %L FROM (SELECT %L::uuid AS empresa) x', pg_temp.mov('a'), (SELECT empresa FROM _fx))), 'Pagamento só se desfaz com pedido e confirmação', 'nem cria o contrário por fora');
SELECT matches(pg_temp.api('lanca', 'UPDATE public.pagamentos_desfeitos SET status = ''confirmado'''), 'permission denied', 'o pedido não se altera pela API');
SELECT is(pg_temp.api('estranho', 'SELECT 1 FROM public.pagamentos_desfeitos'), 'ok 0', 'outra empresa não lê os pedidos');

-- 3. Alçada, recusa e desistência --------------------------------------------------------------------------
SELECT pg_temp.conta('b', 8000, '2031-01-11'), pg_temp.comprovante('b');
SELECT pg_temp.paga('b', 8000);
SELECT pg_temp.pede('lanca', 'b');
SELECT is(pg_temp.decide('analista', 'b'), 'alcada_insuficiente', 'R$ 8.000: o analista não desfaz');
SELECT is(pg_temp.decide('diretora', 'b', false), 'Escreva o motivo da recusa', 'recusar pede motivo');
SELECT is(pg_temp.decide('diretora', 'b', false, 'o pagamento está certo'), 'ok 1', 'a diretora recusa');
SELECT is(pg_temp.conta_agora('b'), 'pago 8000.00 true', 'e nada muda');
SELECT is(pg_temp.pede('lanca', 'b'), 'ok 1', 'pode pedir de novo');
SELECT is(pg_temp.decide('lanca', 'b', false), 'ok 1', 'quem pediu pode desistir');
SELECT is((SELECT string_agg(status, ',' ORDER BY pedido_em, status) FROM public.pagamentos_desfeitos WHERE conta_pagar_id = pg_temp.id('b')), 'cancelado,recusado', 'o histórico fica');

-- Paga, desfaz, cancela e lança outra para o mesmo recebedor: o dia continua somando.
SELECT pg_temp.conta('s', 4900, '2031-02-01'), pg_temp.comprovante('s');
SELECT is(pg_temp.paga('s', 4900), 'ok 1', 'R$ 4.900 pagos');
SELECT pg_temp.pede('lanca', 's'), pg_temp.decide('analista', 's');
SELECT is(pg_temp.conta_agora('s'), 'pendente 0.00 false', 'desfeito pelo analista');
UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = pg_temp.id('s');
INSERT INTO _c (nome) VALUES ('s2');
SELECT pg_temp.api('lanca', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_nome, numero_documento) VALUES (%L, ''_t s2'', 4900, ''2031-03-01'', ''pendente'', %L, ''_t F s'', ''s2'')', pg_temp.id('s2'), empresa)) FROM _fx;
SELECT is(private.valor_para_alcada(pg_temp.id('s2'), 4900), 9800.00, 'a segunda soma com a desfeita: só a Diretora aprova');
SELECT is(private.valor_para_alcada(pg_temp.id('s'), 4900), 4900.00, 'a própria conta não soma o pagamento que ela desfez');

-- 4. Pagamento em partes ----------------------------------------------------------------------------------------
SELECT pg_temp.conta('p', 1000, '2031-01-12'), pg_temp.comprovante('p');
SELECT pg_temp.paga('p', 400);
UPDATE public.movimentacoes SET created_at = created_at - interval '1 minute' WHERE conta_pagar_id = pg_temp.id('p');
SELECT pg_temp.comprovante('p'), pg_temp.paga('p', 600);
SELECT pg_temp.pede('lanca', 'p');
SELECT is(pg_temp.decide('diretora', 'p') || ' ' || pg_temp.conta_agora('p'), 'ok 1 parcial 400.00 true', 'desfazer uma parte deixa a outra paga');

-- 5. O que fica de fora, com o caminho certo -------------------------------------------------------------------------
CREATE FUNCTION pg_temp.impede(p text) RETURNS text LANGUAGE sql AS $$ SELECT private.impedimento_desfazer(pg_temp.mov(p)) ->> 'codigo' $$;
INSERT INTO public.fechamentos_tributarios (empresa_id, ano, mes, status) SELECT empresa, extract(year FROM now())::int, extract(month FROM now())::int, 'fechado' FROM _fx;
SELECT is(pg_temp.impede('b'), 'mes_fechado', 'mês fechado');
SELECT matches(pg_temp.pede('lanca', 'b'), 'Fechamento Mensal', 'diz onde reabrir');
-- O dia vale no horário de Brasília; data sem hora (meia-noite UTC) é o próprio dia.
SELECT is(private.dia_do_lancamento('2026-12-01 01:30+00'), '2026-11-30'::date, '30/11 às 22h30 em Brasília é novembro');
SELECT is(private.dia_do_lancamento('2026-12-01 00:00+00'), '2026-12-01'::date, 'data sem hora continua em dezembro');
INSERT INTO public.fechamentos_tributarios (empresa_id, ano, mes, status) SELECT empresa, 2026, 11, 'fechado' FROM _fx;
UPDATE public.fechamentos_tributarios SET status = 'aberto' WHERE empresa_id = (SELECT empresa FROM _fx) AND (ano, mes) <> (2026, 11);
UPDATE public.movimentacoes SET data_movimentacao = '2026-12-01 01:30+00' WHERE id = pg_temp.mov('b');
SELECT is(pg_temp.impede('b'), 'mes_fechado', 'lançamento da noite do último dia segue o mês fechado');
UPDATE public.movimentacoes SET data_movimentacao = '2026-12-01 00:00+00' WHERE id = pg_temp.mov('b');
SELECT is(pg_temp.impede('b'), NULL, 'o do dia 1º, não');
UPDATE public.movimentacoes SET data_movimentacao = now() WHERE id = pg_temp.mov('b');
UPDATE public.fechamentos_tributarios SET status = 'aberto' WHERE empresa_id = (SELECT empresa FROM _fx);
INSERT INTO public.asaas_transfers (empresa_id, valor, chave_pix, tipo_chave, status, conta_pagar_id, idempotency_key, user_id) SELECT empresa, 1, 'x@y.z', 'EMAIL', 'PENDING', pg_temp.id('b'), '_t b', lanca FROM _fx;
SELECT is(pg_temp.impede('b'), 'pix_enviado', 'PIX enviado');
UPDATE public.asaas_transfers SET status = 'FAILED' WHERE idempotency_key = '_t b';
SELECT is(pg_temp.impede('b'), NULL, 'PIX que falhou não impede');
UPDATE public.movimentacoes SET origem = 'conciliacao' WHERE id = pg_temp.mov('b');
SELECT is(pg_temp.impede('b'), 'conciliado', 'conciliação');
UPDATE public.movimentacoes SET origem = 'manual' WHERE id = pg_temp.mov('b');
SELECT pg_temp.pede('lanca', 'b');
UPDATE public.fechamentos_tributarios SET status = 'fechado' WHERE empresa_id = (SELECT empresa FROM _fx) AND (ano, mes) = (extract(year FROM now())::int, extract(month FROM now())::int);
SELECT matches(pg_temp.decide('diretora', 'b'), 'mês do pagamento está fechado', 'o mês que fecha depois do pedido também impede');

SELECT * FROM finish();
ROLLBACK;
