-- ============================================================
-- pgTAP: o que soma para quem recebe, pelo registro no servidor e em sete dias
-- (migration 20261229190100_soma_por_recebedor_pelo_registro.sql)
--
-- Cada passo roda como a API roda. compras pede, ana é a analista, dora é a Diretora, otto paga.
--   psql "$DATABASE_URL" -f supabase/tests/sql/soma_por_recebedor.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(36);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS compras, gen_random_uuid() AS ana, gen_random_uuid() AS dora, gen_random_uuid() AS otto,
  gen_random_uuid() AS empresa, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT e.key AS nome, e.value::uuid AS id FROM _fx f, jsonb_each_text(to_jsonb(f) - 'empresa' - 'hoje') e;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, compras, '_t soma', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, empresa, 'financeiro', true FROM _p p, _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, user_id, email, full_name) SELECT id, id, nome || '@teste.invalid', nome FROM _p ON CONFLICT (id) DO UPDATE SET full_name = excluded.full_name;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT ana, 'analista_financeiro' FROM _fx UNION ALL SELECT dora, 'diretora_financeira' FROM _fx;
INSERT INTO storage.buckets (id, name) VALUES ('financeiro', 'financeiro') ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT id::text FROM _p WHERE nome = p_quem), '');
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
END $$;
CREATE TEMP TABLE _f (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
INSERT INTO _f (nome) VALUES ('grafica'), ('filial'), ('outra'), ('mesmo_pix'), ('fabrica'), ('atrasado');
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT f.id, '_t ' || f.nome, CASE f.nome WHEN 'grafica' THEN '20000001000199' WHEN 'filial' THEN '20000001000270' WHEN 'outra' THEN '20000003000199' WHEN 'mesmo_pix' THEN '20000004000199' WHEN 'atrasado' THEN '20000006000199' ELSE '20000005000199' END, empresa FROM _f f, _fx;
CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p $$;
CREATE FUNCTION pg_temp.conta(p text, p_valor numeric, p_forn text, p_vence int) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid; r text; v_doc text := '_t/' || gen_random_uuid() || '.pdf'; BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING id INTO v;
  r := pg_temp.api('compras', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, fornecedor_nome, user_id, numero_documento) VALUES (%L, %L, %s, %L, ''pendente'', %L, %L, %L, %L, %L) RETURNING ''ok''',
    v, '_t ' || p, p_valor, (SELECT hoje + p_vence FROM _fx), (SELECT empresa FROM _fx), (SELECT id FROM _f WHERE nome = p_forn), '_t ' || p_forn, (SELECT compras FROM _fx), p));
  IF r <> 'ok' THEN RETURN r; END IF;
  PERFORM pg_temp.api('compras', format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por) VALUES (%L, %L, %L) RETURNING ''ok''', v, (SELECT compras FROM _fx), (SELECT compras FROM _fx)));
  INSERT INTO storage.objects (bucket_id, name) VALUES ('financeiro', v_doc);
  INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, user_id, storage_path, finalidade, nome_arquivo, url) SELECT 'contas_pagar', v, empresa, compras, v_doc, 'comprovante_pagamento', 't.pdf', v_doc FROM _fx;
  RETURN (SELECT status FROM public.contas_pagar WHERE id = v); END $$;
CREATE FUNCTION pg_temp.aprova(p text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.aprovar_solicitacao_pagamento(%L) ->> ''status''', (SELECT s.id FROM public.solicitacoes_aprovacao s WHERE s.conta_pagar_id = pg_temp.id(p) ORDER BY s.solicitado_em DESC LIMIT 1))) $$;
CREATE FUNCTION pg_temp.paga(p text, p_dia int DEFAULT 0, p_motivo text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(NULLIF(pg_temp.api('otto', format('SELECT public.registrar_pagamento_titulo(%L, (SELECT valor FROM public.contas_pagar WHERE id = %L), %L, NULL, %L)::text', pg_temp.id(p), pg_temp.id(p), (SELECT hoje + p_dia FROM _fx), p_motivo)), ''), 'pago') $$;
CREATE FUNCTION pg_temp.na_alcada(p text) RETURNS numeric LANGUAGE sql AS $$
  SELECT (pg_temp.api('otto', format('SELECT public.situacao_aprovacao_conta(%L) ->> ''valor_na_alcada''', pg_temp.id(p))))::numeric $$;
-- O tempo passa: o que foi registrado fica N dias mais velho.
CREATE FUNCTION pg_temp.passam_dias(p text, n int) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  SET LOCAL session_replication_role = replica;
  UPDATE private.saidas_registradas SET registrado_em = registrado_em - make_interval(days => n), data_informada = data_informada - n WHERE conta_pagar_id = pg_temp.id(p);
  UPDATE public.movimentacoes SET data_movimentacao = data_movimentacao - make_interval(days => n), created_at = created_at - make_interval(days => n) WHERE conta_pagar_id = pg_temp.id(p);
  UPDATE public.contas_pagar SET data_pagamento = data_pagamento - n, data_vencimento = data_vencimento - n WHERE id = pg_temp.id(p);
  SET LOCAL session_replication_role = origin; END $$;

-- 1. A data informada não escapa da soma do dia --------------------------------------------------------
INSERT INTO public.parametros_pagamento (chave, valor, motivo) VALUES ('soma_dias', 1, '_t: só o dia');
SELECT is(pg_temp.conta('a1', 4000, 'grafica', 10) || ' ' || pg_temp.aprova('a1', 'ana'), 'pendente aprovado', 'primeira de R$ 4.000');
SELECT is(pg_temp.conta('a2', 4000, 'grafica', 20) || ' ' || pg_temp.aprova('a2', 'ana'), 'pendente aprovado', 'segunda, com outro vencimento');
SELECT is(pg_temp.paga('a1'), 'pago', 'a primeira é paga');
SELECT is(pg_temp.paga('a2'), 'Pagamento a fornecedor exige aprovação na alçada', 'a segunda no mesmo dia soma R$ 8.000');
SELECT is(pg_temp.paga('a2', -1), 'Diga por que a data é anterior a hoje', 'com a data de ontem, pede o motivo');
SELECT is(pg_temp.paga('a2', -1, 'saiu ontem no banco'), 'Pagamento a fornecedor exige aprovação na alçada', 'e com o motivo continua somando');
SELECT is(pg_temp.api('otto', format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor, data_pagamento = %L WHERE id = %L RETURNING status', (SELECT hoje - 1 FROM _fx), pg_temp.id('a2'))), 'Data anterior a hoje só pela tela de pagamento, com o motivo', 'direto na conta, a data anterior não entra');
SELECT pg_temp.passam_dias('a1', 1);
SELECT is(pg_temp.paga('a2'), 'pago', 'no dia seguinte, não soma mais');
SELECT is((SELECT count(*) || ' ' || bool_and(s.registrado_por = otto AND s.valor = 4000) FROM private.saidas_registradas s, _fx WHERE s.conta_pagar_id IN (pg_temp.id('a1'), pg_temp.id('a2')) GROUP BY otto), '2 true', 'cada pagamento fica com a hora do servidor e quem registrou');
SELECT is(pg_temp.conta('a3', 1000, 'outra', 10) || ' ' || pg_temp.aprova('a3', 'ana') || ' ' || pg_temp.paga('a3', -1, 'saiu ontem no banco'), 'pendente aprovado pago', 'data de ontem com motivo, dentro do limite: entra');
SELECT is((SELECT m.observacoes || ' ' || (private.dia_do_lancamento(m.data_movimentacao) = hoje - 1) FROM public.movimentacoes m, _fx WHERE m.conta_pagar_id = pg_temp.id('a3')), 'saiu ontem no banco true', 'e guarda a data e o motivo');

-- 2. Sete dias ------------------------------------------------------------------------------------------------
INSERT INTO public.parametros_pagamento (chave, valor, motivo) VALUES ('soma_dias', 7, '_t: a regra');
SELECT is(pg_temp.conta('n1', 4900, 'fabrica', 30) || ' ' || pg_temp.aprova('n1', 'ana'), 'pendente aprovado', 'nota de R$ 4.900: a analista aprova');
SELECT is(pg_temp.conta('n2', 4900, 'fabrica', 31) || ' ' || pg_temp.na_alcada('n2'), 'pendente 9800.00', 'a segunda, no dia seguinte, soma');
SELECT is(pg_temp.aprova('n2', 'ana'), 'alcada_insuficiente', 'e a analista não aprova mais');
SELECT is(pg_temp.paga('n1'), 'Pagamento a fornecedor exige aprovação na alçada', 'nem a primeira sai: as duas vão juntas');
SELECT is(pg_temp.conta('n3', 4900, 'fabrica', 34) || ' ' || pg_temp.na_alcada('n3'), 'pendente 14700.00', 'três notas na semana');
SELECT is(pg_temp.api('dora', format('SELECT string_agg(x ->> ''descricao'', '', '') FROM jsonb_array_elements(public.situacao_aprovacao_conta(%L) -> ''somam'') x', pg_temp.id('n3'))), '_t n1, _t n2', 'quem aprova vê a lista junta');
SELECT is(pg_temp.aprova('n3', 'dora') || ' ' || pg_temp.paga('n3'), 'aprovado pago', 'a Diretora aprova, e sai');
SELECT is(pg_temp.conta('n4', 1000, 'fabrica', 60) || ' ' || pg_temp.na_alcada('n4'), 'pendente 5900.00', 'outra, com vencimento longe, soma com a que saiu hoje');
SELECT pg_temp.passam_dias('n3', 6);
SELECT is(pg_temp.na_alcada('n4'), 5900.00, 'seis dias depois ainda soma');
SELECT pg_temp.passam_dias('n3', 1);
SELECT is(pg_temp.na_alcada('n4'), 1000.00, 'no oitavo dia, não');

SELECT pg_temp.passam_dias(n, 30) FROM unnest(ARRAY['a1', 'a2', 'a3']) n;   -- o que já saiu fica fora da janela
-- 3. Quem é o mesmo recebedor ------------------------------------------------------------------------------------
SELECT is(pg_temp.conta('m1', 3000, 'filial', 100) || ' ' || pg_temp.conta('m2', 3000, 'grafica', 101) || ' ' || pg_temp.na_alcada('m2'), 'pendente pendente 6000.00', 'outro CNPJ da mesma empresa soma');
SELECT is(pg_temp.conta('m3', 3000, 'outra', 200) || ' ' || pg_temp.conta('m4', 3000, 'mesmo_pix', 201) || ' ' || pg_temp.na_alcada('m4'), 'pendente pendente 3000.00', 'empresas diferentes não somam');
INSERT INTO public.fornecedor_chaves_pix (fornecedor_id, empresa_id, tipo_chave, chave_pix, titular_documento, status, cadastrada_por)
SELECT f.id, empresa, 'EMAIL', CASE f.nome WHEN 'outra' THEN 'Paga@x.com' ELSE 'paga@x.com ' END, CASE f.nome WHEN 'outra' THEN '20000003000199' ELSE '20000004000199' END, 'pendente', compras FROM _f f, _fx WHERE f.nome IN ('outra', 'mesmo_pix');
SELECT is(pg_temp.na_alcada('m4'), 6000.00, 'com a mesma chave PIX, somam');
UPDATE public.fornecedor_chaves_pix SET status = 'revogada', revogada_em = now() WHERE fornecedor_id = (SELECT id FROM _f WHERE nome = 'mesmo_pix');
SELECT is(pg_temp.na_alcada('m4'), 6000.00, 'chave revogada continua dizendo quem recebia por ela');
-- Registro atrasado: valem a semana de hoje e a semana da data, não tudo o que há entre elas.
SELECT is(pg_temp.conta('r1', 2000, 'atrasado', 400) || pg_temp.conta('r2', 2000, 'atrasado', 420) || pg_temp.conta('r3', 2000, 'atrasado', 440), 'pendentependentependente', 'fornecedor de todo mês');
SELECT is(pg_temp.aprova('r1', 'ana') || ' ' || pg_temp.paga('r1') || ' ' || pg_temp.aprova('r3', 'dora'), 'aprovado pago aprovado', 'um mês pago');
SELECT pg_temp.passam_dias('r1', 30);
SELECT is(pg_temp.aprova('r2', 'ana') || ' ' || pg_temp.paga('r2', -60, 'o boleto antigo não tinha sido lançado'), 'aprovado pago', 'pagamento de 60 dias atrás não soma com o do mês passado');

-- 4. Compra com pedido não é divisão --------------------------------------------------------------------------------
SELECT is(pg_temp.conta('c1', 3000, 'outra', 300) || ' ' || pg_temp.conta('c2', 3000, 'outra', 303) || ' ' || pg_temp.na_alcada('c2'), 'pendente pendente 6000.00', 'sem pedido de compra, somam');
SET LOCAL session_replication_role = replica;
INSERT INTO public.pagamento_solicitado_parcelas (origem, evento_id, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, conta_pagar_id, empresa_id, fornecedor_id, valor_solicitado, gatilho, liberacao_status, liberada_em)
SELECT 'supply', gen_random_uuid(), gen_random_uuid(), 1, 1, n, pg_temp.id(n), empresa, (SELECT id FROM _f WHERE nome = 'outra'), 3000, 'entrada', 'liberada', now() FROM _fx, unnest(ARRAY['c1', 'c2']) n;
SET LOCAL session_replication_role = origin;
SELECT is(pg_temp.na_alcada('c2'), 3000.00, 'com pedido de compra cada uma, várias compras na semana não somam');
SELECT is(pg_temp.conta('c3', 3000, 'outra', 302) || ' ' || pg_temp.na_alcada('c3') || ' ' || pg_temp.na_alcada('c2'), 'pendente 3000.00 3000.00', 'nota sem pedido não puxa as compras com pedido');
UPDATE public.contas_pagar SET data_vencimento = (SELECT hoje + 303 FROM _fx) WHERE id = pg_temp.id('c1');
SELECT is(pg_temp.na_alcada('c2'), 6000.00, 'compras no mesmo dia somam como antes');

-- 5. O que é fechado, e o que já existia ------------------------------------------------------------------------------
SELECT is(pg_temp.api('ana', 'SELECT count(*)::text FROM private.saidas_registradas'), 'permission denied for table saidas_registradas', 'o registro não se lê nem se muda pela API');
SELECT is(pg_temp.api('dora', 'UPDATE public.parametros_pagamento SET valor = 1 RETURNING ''mudou'''), 'permission denied for table parametros_pagamento', 'nem o tamanho da janela');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c WHERE (c.status = 'pago' OR COALESCE(c.valor_pago, 0) > 0) AND NOT EXISTS (SELECT 1 FROM private.saidas_registradas s WHERE s.conta_pagar_id = c.id)), 0, 'nenhum pagamento sem registro, nem os antigos');
SELECT is((SELECT count(*)::int FROM private.saidas_registradas s WHERE s.conta_pagar_id = pg_temp.id('n3')), 1, 'um registro por pagamento');

SELECT * FROM finish();
ROLLBACK;
