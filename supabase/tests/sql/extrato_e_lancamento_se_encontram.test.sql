-- ============================================================
-- pgTAP: extrato e lancamento do Asaas se encontram, e desfazer volta igual (20261231200000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/extrato_e_lancamento_se_encontram.test.sql
-- Insere extrato e movimentacao DE VERDADE: o gatilho roda como roda em producao.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(18);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS otto, gen_random_uuid() AS dora, gen_random_uuid() AS empresa, gen_random_uuid() AS outra,
  gen_random_uuid() AS asaas, gen_random_uuid() AS itau, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT 'otto' AS nome, otto AS id FROM _fx UNION ALL SELECT 'dora', dora FROM _fx;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, otto, '_t extrato', '11444777000161' FROM _fx UNION ALL SELECT outra, otto, '_t outra', '22555888000172' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, e, 'financeiro', true FROM _p p, _fx, LATERAL unnest(ARRAY[empresa, outra]) e ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT dora, 'diretora_financeira' FROM _fx;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, nome, agencia, conta, tipo_conta, saldo_atual)
SELECT asaas, empresa, 'Asaas', '461', '_t Asaas', '1', '1', 'corrente', 10000 FROM _fx UNION ALL SELECT itau, outra, 'Itaú', '341', '_t Itaú', '1', '2', 'corrente', 500 FROM _fx;

CREATE TEMP TABLE _l (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
-- Uma linha do extrato, como a importacao grava (o gatilho roda no INSERT).
CREATE FUNCTION pg_temp.linha(p text, p_valor numeric, p_banco text DEFAULT 'asaas', p_dias int DEFAULT 0) RETURNS uuid LANGUAGE plpgsql AS $$ DECLARE v uuid; BEGIN
  INSERT INTO _l (nome) VALUES (p) RETURNING id INTO v;
  INSERT INTO public.transacoes_bancarias (id, conta_bancaria_id, data, descricao, valor, saldo, tipo, conciliada, status)
  SELECT v, CASE p_banco WHEN 'asaas' THEN asaas ELSE itau END, hoje - p_dias, '_t ' || p, p_valor, 0, CASE WHEN p_valor < 0 THEN 'despesa' ELSE 'receita' END::public.tipo_transacao, false, 'pendente' FROM _fx;
  RETURN v; END $$;
-- O lancamento que a confirmacao do Asaas cria (o gatilho roda no INSERT).
CREATE FUNCTION pg_temp.lancamento(p_ref text, p_valor numeric, p_tipo text DEFAULT 'entrada', p_banco text DEFAULT 'asaas', p_dias int DEFAULT 0) RETURNS uuid LANGUAGE plpgsql AS $$ DECLARE v uuid := gen_random_uuid(); BEGIN
  INSERT INTO public.movimentacoes (id, empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, descricao, ref_origem, origem)
  SELECT v, CASE p_banco WHEN 'asaas' THEN empresa ELSE outra END, CASE p_banco WHEN 'asaas' THEN asaas ELSE itau END, p_tipo, p_valor, hoje - p_dias, '_t ' || p_ref, p_ref, 'asaas' FROM _fx;
  RETURN v; END $$;
CREATE FUNCTION pg_temp.par(p_linha text) RETURNS uuid LANGUAGE sql AS $$ SELECT COALESCE(
  (SELECT t.id FROM public.transacoes_bancarias t JOIN _l l ON l.id = t.id WHERE l.nome = p_linha AND t.conciliada),
  (SELECT t.id FROM public.transacoes_bancarias t JOIN _l l ON l.id = t.id WHERE l.nome = p_linha)) $$;
CREATE FUNCTION pg_temp.casar(p_linha text) RETURNS text LANGUAGE sql AS $$ SELECT COALESCE(
  (SELECT CASE WHEN t.conciliada THEN 'ligado' ELSE 'solto' END FROM public.transacoes_bancarias t JOIN _l l ON l.id = t.id WHERE l.nome = p_linha),
  'sem linha')$$;
CREATE FUNCTION pg_temp.do_lancamento(p_mov uuid) RETURNS text LANGUAGE sql AS $$ SELECT COALESCE(
  (SELECT m.transacao_bancaria_id::text FROM public.movimentacoes m WHERE m.id = p_mov), 'sem lancamento') $$;
CREATE FUNCTION pg_temp.desfaz(p_linha text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN
  PERFORM public.desfazer_conciliacao_manual(pg_temp.par(p_linha), (SELECT otto FROM _fx)); RETURN 'desfez';
EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.concilia_sem_titulo(p_linha text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN
  PERFORM public.confirmar_conciliacao_manual(pg_temp.par(p_linha), (SELECT dora FROM _fx), NULL, NULL, 0); RETURN 'conciliou';
EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.api(p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := (SELECT otto::text FROM _fx);
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  EXECUTE format('SET LOCAL ROLE %I', 'authenticated');
  EXECUTE p_sql INTO r; RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
END $$;

-- 1. O extrato que chega primeiro encontra o lancamento --------------------------------------------------------------
SELECT pg_temp.linha('e1', 150);
SELECT is(pg_temp.casar('e1'), 'solto', 'linha do extrato entra solta, sem lancamento nenhum ainda');
SELECT pg_temp.lancamento('pix:' || gen_random_uuid(), 150, 'entrada') AS m1 \gset
SELECT is(pg_temp.casar('e1'), 'ligado', 'o lancamento do Asaas encontra a linha do extrato e liga');
SELECT is(pg_temp.do_lancamento(:'m1'), pg_temp.par('e1')::text, 'e a ligacao e a mesma linha, dos dois lados');
SELECT is((SELECT count(*)::int FROM public.movimentacoes WHERE transacao_bancaria_id = pg_temp.par('e1')), 1, 'uma linha, um lancamento so');

-- 2. O lancamento que chega primeiro encontra o extrato --------------------------------------------------------------
SELECT pg_temp.lancamento('pix:' || gen_random_uuid(), 90, 'saida') AS m2 \gset
SELECT is(pg_temp.do_lancamento(:'m2'), 'sem lancamento', 'lancamento sem extrato ainda fica solto do outro lado');
SELECT pg_temp.linha('s2', -90) AS l2 \gset
SELECT is(pg_temp.casar('s2'), 'ligado', 'a linha do extrato chega depois e encontra o lancamento');
SELECT is(pg_temp.do_lancamento(:'m2'), (SELECT id::text FROM _l WHERE nome = 's2'), 'ligado na linha certa');

-- 3. O que NAO e do Asaas nao se encontra ------------------------------------------------------------------------------
SELECT pg_temp.linha('x1', 70, 'asaas', 1) AS lx1 \gset
SELECT pg_temp.lancamento('manual:', 70) AS m3 \gset
SELECT is(pg_temp.casar('x1'), 'solto', 'lancamento posicionado a mao nao e sequestrado por linha parecida');
SELECT pg_temp.linha('x2', 80, 'asaas', 2);
SELECT is(pg_temp.casar('x2') || ' ' || COALESCE((SELECT conciliada::text FROM public.transacoes_bancarias WHERE id = (SELECT id FROM _l WHERE nome = 'x2')), '?'), 'solto false', 'valor sem lancamento do Asaas correspondente fica solto');
SELECT pg_temp.lancamento('pix:' || gen_random_uuid(), 120, 'entrada', 'outra', 0) AS m4 \gset
SELECT pg_temp.linha('x3', 120) AS lx3 \gset
SELECT is(pg_temp.casar('x3'), 'solto', 'lancamento de outra conta bancaria nao se liga a esta linha');

-- 4. Nada disso derruba o INSERT -----------------------------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM public.transacoes_bancarias t, _fx WHERE t.conta_bancaria_id IN (asaas, itau) AND t.deleted_at IS NULL), 5, 'as 5 linhas de extrato entraram, nenhuma derrubou o INSERT');
SELECT is((SELECT count(*)::int FROM public.movimentacoes m, _fx WHERE m.ref_origem LIKE 'pix:%'), 3, 'os 3 lancamentos do Asaas entraram, nenhum derrubou o INSERT');

-- 5. Desfazer a conciliacao devolve tudo como estava ----------------------------------------------------------------------
SELECT pg_temp.concilia_sem_titulo('e1');
SELECT is(pg_temp.desfaz('e1'), 'desfez', 'desfazer roda inteiro, sem estourar');
SELECT is(pg_temp.casar('e1'), 'solto', 'a linha volta a ficar solta');
SELECT is(pg_temp.do_lancamento(:'m1'), 'sem lancamento', 'o lancamento volta a ficar sem linha, e continua no caixa');
SELECT is((SELECT count(*)::int FROM public.movimentacoes m WHERE m.id = :'m1' AND m.deleted_at IS NULL), 1, 'o dinheiro do Asaas nao sai do caixa ao desfazer');

-- 6. E refazer liga de novo ---------------------------------------------------------------------------------------------
SELECT is(pg_temp.concilia_sem_titulo('e1'), 'conciliou', 'conciliar de novo, sem titulo, nao e recusado');
SELECT is(pg_temp.casar('e1'), 'ligado', 'ao conciliar de novo, a linha encontra o mesmo lancamento');

SELECT * FROM finish();
ROLLBACK;
