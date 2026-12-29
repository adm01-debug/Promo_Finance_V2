-- ============================================================
-- pgTAP: PIX confirmado entra sozinho no caixa (migration 20261229190400)
--   psql "$DATABASE_URL" -f supabase/tests/sql/pix_entra_no_caixa.test.sql
-- O estado do PIX muda com o papel do servidor, como faz a função asaas-webhook.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(38);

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
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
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

-- 1. A confirmação lança ----------------------------------------------------------------------------------
SELECT pg_temp.conta('a', 1000);
SELECT is(pg_temp.pix('a', 1000) || ' ' || pg_temp.situacao('a') || ' ' || pg_temp.caixa('a'), 'ok pendente 0.00 nada', 'PIX a caminho não entra no caixa');
SELECT is(pg_temp.banco('a1000', 'DONE'), 'DONE', 'o banco confirma');
SELECT is(pg_temp.situacao('a') || ' ' || pg_temp.caixa('a'), 'pago 1000.00 saida 1000.00 pix', 'a saída entra e a conta fica paga');
SELECT is(pg_temp.saldo(), '9000.00 500.00', 'na conta Asaas da empresa');
SELECT is((SELECT (m.created_by = dora)::text || ' ' || (private.dia_do_lancamento(m.data_movimentacao) = hoje)::text FROM public.movimentacoes m, _fx WHERE m.conta_pagar_id = pg_temp.id('a')), 'true true', 'com a data de hoje e quem mandou o PIX');
SELECT is(pg_temp.banco('a1000', 'DONE') || ' ' || pg_temp.caixa('a') || ' ' || pg_temp.saldo(), 'DONE saida 1000.00 pix 9000.00 500.00', 'a confirmação repetida não lança de novo');
SELECT is((SELECT count(*)::int FROM private.saidas_registradas s WHERE s.conta_pagar_id = pg_temp.id('a')), 1, 'e conta na soma de quem recebe');

-- 2. Parte à mão, parte por PIX ---------------------------------------------------------------------------------
SELECT pg_temp.conta('b', 1000);
SELECT is(pg_temp.pix('b', 200), 'ok', 'PIX de parte da conta');
SELECT is(private.ja_saiu(pg_temp.id('b'), 300)::numeric(12, 2), 500.00, 'R$ 300 pagos e R$ 200 a caminho: saíram R$ 500');
SELECT is(pg_temp.banco('b200', 'DONE') || ' ' || pg_temp.situacao('b'), 'DONE parcial 200.00', 'confirmado, a conta fica parcial');
SELECT is(private.ja_saiu(pg_temp.id('b'), 200)::numeric(12, 2), 200.00, 'e não conta duas vezes');
SELECT is(pg_temp.pix('b', 300, 'DONE'), 'ok', 'PIX que já nasce confirmado');
SELECT is(pg_temp.situacao('b') || ' ' || pg_temp.caixa('b'), 'parcial 500.00 saida 200.00 pix, saida 300.00 pix', 'também entra');

-- 3. O banco volta atrás ---------------------------------------------------------------------------------------------
SELECT is(pg_temp.banco('b300', 'FAILED') || ' ' || pg_temp.situacao('b'), 'FAILED parcial 200.00', 'devolvido: a conta volta ao que estava');
SELECT is(pg_temp.caixa('b') || ' ' || pg_temp.saldo(), 'saida 200.00 pix, saida 300.00 pix, entrada 300.00 estorno 8800.00 500.00', 'com o contrário ao lado, sem apagar, e o saldo volta');
SELECT is(pg_temp.banco('b300', 'CANCELLED') || ' ' || pg_temp.caixa('b'), 'CANCELLED saida 200.00 pix, saida 300.00 pix, entrada 300.00 estorno', 'só uma vez');
SELECT is(pg_temp.banco('b300', 'DONE') || ' ' || pg_temp.situacao('b') || ' ' || pg_temp.saldo(), 'DONE parcial 500.00 8500.00 500.00', 'e se o banco confirmar de novo, entra de novo');
SELECT pg_temp.conta('c', 100);
SELECT is((SELECT c.data_pagamento = hoje FROM public.contas_pagar c, _fx WHERE c.id = pg_temp.id('b')), true, 'com a data do pagamento');
SELECT is(pg_temp.banco('b300', 'FAILED') || ' ' || pg_temp.banco('b200', 'FAILED') || ' ' || pg_temp.situacao('b'), 'FAILED FAILED pendente 0.00', 'tudo devolvido: a conta reabre');
SELECT is((SELECT data_pagamento FROM public.contas_pagar WHERE id = pg_temp.id('b')), NULL, 'sem data de pagamento');
SELECT is(pg_temp.banco('b200', 'DONE') || ' ' || pg_temp.banco('b300', 'DONE') || ' ' || pg_temp.situacao('b') || ' ' || pg_temp.saldo(), 'DONE DONE parcial 500.00 8500.00 500.00', 'confirmados de novo');
SELECT is(pg_temp.pix('c', 100) || ' ' || pg_temp.banco('c100', 'FAILED') || ' ' || pg_temp.caixa('c'), 'ok FAILED nada', 'PIX que falhou sem confirmar não mexe no caixa');

-- 4. Sem conta Asaas, e quando não dá para lançar ----------------------------------------------------------------------
SELECT pg_temp.conta('d', 50, (SELECT semconta FROM _fx));
SELECT pg_temp.pix('d', 50, 'DONE');
SELECT is(pg_temp.situacao('d') || ' ' || (SELECT m.observacoes FROM public.movimentacoes m WHERE m.conta_pagar_id = pg_temp.id('d')), 'pago 50.00 Sem conta Asaas em Contas Bancárias: o saldo não mudou.', 'empresa sem conta Asaas cadastrada: lança e diz');
SELECT pg_temp.conta('e', 80), pg_temp.pix('e', 80);
SET LOCAL session_replication_role = replica;
UPDATE public.contas_pagar SET valor = 10 WHERE id = pg_temp.id('e');
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.banco('e80', 'DONE') || ' ' || pg_temp.caixa('e'), 'DONE nada', 'o que não dá para lançar não perde a confirmação do banco');
SELECT matches((SELECT string_agg(DISTINCT a.mensagem, ' | ') FROM public.alertas a, _fx WHERE a.user_id = otto AND a.tipo = 'pix_sem_caixa'), 'R\$ 80,00 \(_t e\).*Pagamento maior que o saldo', 'e o Financeiro é avisado, com o motivo');
SELECT is(private.ja_saiu(pg_temp.id('e'), 0)::numeric(12, 2), 80.00, 'e continua contando como dinheiro que saiu');

-- 5. Ninguém escreve por fora ----------------------------------------------------------------------------------------------
SELECT is(pg_temp.api('otto', format('INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, descricao, ref_origem) VALUES (%L, ''saida'', 1, now(), ''_t'', ''pix:%s'') RETURNING ''entrou''', (SELECT empresa FROM _fx), gen_random_uuid())), 'Este lançamento nasce com a confirmação do Asaas', 'lançamento de PIX não se forja');
SELECT is(pg_temp.api('servidor', format('UPDATE public.movimentacoes SET valor = 1 WHERE conta_pagar_id = %L RETURNING ''mudou''', pg_temp.id('a'))), 'Lançamento confirmado pelo Asaas não muda nem se exclui', 'nem muda, nem pelo servidor');
SELECT ok(pg_temp.api('otto', format('UPDATE public.movimentacoes SET deleted_at = now() WHERE conta_pagar_id = %L RETURNING ''mudou''', pg_temp.id('a'))) ~ 'não muda nem se exclui|não se altera', 'nem some');
SELECT is(pg_temp.api('otto', format('UPDATE public.movimentacoes SET observacoes = ''_t'' WHERE conta_pagar_id = %L RETURNING ''ok''', pg_temp.id('a'))), 'ok', 'a observação muda');
SELECT is(private.impedimento_desfazer((SELECT m.id FROM public.movimentacoes m WHERE m.conta_pagar_id = pg_temp.id('a'))) ->> 'codigo', 'pix_enviado', 'e PIX que saiu não se desfaz à mão');

-- Entrou sem conta bancária: liga uma vez à conta certa, e só isso.
CREATE TEMP TABLE _nova AS SELECT gen_random_uuid() AS id;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, nome, agencia, conta, tipo_conta, saldo_atual) SELECT n.id, semconta, 'Asaas', '461', '_t Asaas 2', '1', '9', 'corrente', 1000 FROM _fx, _nova n;
SELECT is(pg_temp.api('servidor', format('UPDATE public.movimentacoes SET conta_bancaria_id = %L, valor = 1 WHERE conta_pagar_id = %L RETURNING ''mudou''', (SELECT id FROM _nova), pg_temp.id('d'))), 'Lançamento confirmado pelo Asaas não muda nem se exclui', 'com o valor junto, não');
SELECT is(pg_temp.api('servidor', format('UPDATE public.movimentacoes SET conta_bancaria_id = %L WHERE conta_pagar_id = %L RETURNING ''ligou''', (SELECT id FROM _nova), pg_temp.id('d'))) || ' ' || (SELECT saldo_atual::numeric(12, 2) FROM public.contas_bancarias b, _nova n WHERE b.id = n.id), 'ligou 1000.00', 'só a conta bancária, sim');
SELECT is((SELECT saldo_atual::numeric(12, 2) FROM public.contas_bancarias b, _nova n WHERE b.id = n.id), 950.00, 'e o saldo dela passa a contar a saída');
SELECT is(pg_temp.api('servidor', format('UPDATE public.movimentacoes SET conta_bancaria_id = %L WHERE conta_pagar_id = %L RETURNING ''mudou''', (SELECT itau FROM _fx), pg_temp.id('d'))), 'Lançamento confirmado pelo Asaas não muda nem se exclui', 'uma vez só');
SELECT pg_temp.conta('x', 70);
SELECT is(pg_temp.pix('x', 70), 'ok', 'PIX a caminho');
UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = pg_temp.id('x');
SELECT is(pg_temp.banco('x70', 'DONE') || ' ' || pg_temp.caixa('x'), 'DONE saida 70.00 pix', 'conta cancelada com o PIX a caminho: o dinheiro saiu, e entra no caixa');
SELECT is((SELECT entidade_tipo || ' ' || acao_url FROM public.alertas a, _fx WHERE a.titulo = 'PIX saiu de uma conta cancelada' AND a.user_id = otto), 'conta_pagar /contas-pagar', 'com aviso ao Financeiro');

SELECT * FROM finish();
ROLLBACK;
