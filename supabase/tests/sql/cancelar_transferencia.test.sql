-- ============================================================
-- pgTAP: cancelar transferência com duas pessoas, sem apagar lançamento
-- (migration 20261229190200_cancelar_transferencia_com_duas_pessoas.sql)
--   psql "$DATABASE_URL" -f supabase/tests/sql/cancelar_transferencia.test.sql
-- Cada passo roda como a API roda. otto transfere, bia pede, ana é a analista, dora é a Diretora.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(38);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS otto, gen_random_uuid() AS bia, gen_random_uuid() AS ana, gen_random_uuid() AS dora, gen_random_uuid() AS fora,
  gen_random_uuid() AS empresa, gen_random_uuid() AS outra, gen_random_uuid() AS c1, gen_random_uuid() AS c2, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT e.key AS nome, e.value::uuid AS id FROM _fx f, jsonb_each_text(to_jsonb(f) - '{empresa,outra,c1,c2,hoje}'::text[]) e;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, otto, '_t transf', '11444777000161' FROM _fx UNION ALL SELECT outra, fora, '_t outra', '22555888000172' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, CASE p.nome WHEN 'fora' THEN outra ELSE empresa END, 'financeiro', true FROM _p p, _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
UPDATE public.user_empresas u SET ativo = false FROM _fx WHERE u.user_id = fora AND u.empresa_id <> outra;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT ana, 'analista_financeiro' FROM _fx UNION ALL SELECT dora, 'diretora_financeira' FROM _fx UNION ALL SELECT otto, 'diretora_financeira' FROM _fx UNION ALL SELECT fora, 'diretora_financeira' FROM _fx;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, nome, agencia, conta, tipo_conta, saldo_atual) SELECT c1, empresa, '_t', '001', '_t um', '1', '1', 'corrente', 10000 FROM _fx UNION ALL SELECT c2, empresa, '_t', '001', '_t dois', '1', '2', 'corrente', 0 FROM _fx;
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT id::text FROM _p WHERE nome = p_quem), ''); v_role text := CASE p_quem WHEN 'servico' THEN 'service_role' ELSE 'authenticated' END;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_role, true),
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
END $$;
CREATE TEMP TABLE _t (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _t WHERE nome = p $$;
CREATE FUNCTION pg_temp.transfere(p text, p_valor numeric, p_destino boolean DEFAULT true, p_autor uuid DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  INSERT INTO _t (nome) VALUES (p);
  SELECT pg_temp.api('otto', format('INSERT INTO public.transferencias (id, empresa_id, conta_origem_id, conta_destino_id, valor, data_transferencia, descricao, status, user_id) VALUES (%L, %L, %L, %L, %s, %L, %L, ''realizado'', %L) RETURNING ''ok''',
    pg_temp.id(p), empresa, c1, CASE WHEN p_destino THEN c2 END, p_valor, hoje - 3, '_t ' || p, p_autor)) FROM _fx $$;
CREATE FUNCTION pg_temp.pede(p text, p_quem text, p_motivo text DEFAULT 'conta errada') RETURNS text LANGUAGE sql AS $$
  SELECT regexp_replace(pg_temp.api(p_quem, format('SELECT public.pedir_cancelar_transferencia(%L, %L)::text', pg_temp.id(p), p_motivo)), '^[0-9a-f-]{36}$', 'ok') $$;
CREATE FUNCTION pg_temp.decide(p text, p_quem text, p_sim boolean, p_motivo text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.decidir_cancelar_transferencia(%L, %L, %L) ->> ''status''', (SELECT id FROM public.transferencias_canceladas WHERE transferencia_id = pg_temp.id(p) ORDER BY status = 'pendente' DESC, pedido_em DESC, id LIMIT 1), p_sim, p_motivo)) $$;
CREATE FUNCTION pg_temp.saldos() RETURNS text LANGUAGE sql AS $$ SELECT string_agg(saldo_atual::numeric(12,2)::text, ' ' ORDER BY nome DESC) FROM public.contas_bancarias, _fx WHERE id IN (c1, c2) $$;
CREATE FUNCTION pg_temp.caixa(p text) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(m.tipo || CASE WHEN m.estorno_de IS NOT NULL THEN ' contrário' ELSE '' END, ', ' ORDER BY m.estorno_de IS NOT NULL, m.tipo) FROM public.movimentacoes m WHERE m.transferencia_id = pg_temp.id(p) AND m.deleted_at IS NULL $$;

-- 1. Duas pessoas ------------------------------------------------------------------------------------------
SELECT is(pg_temp.transfere('a', 3000) || ' ' || pg_temp.saldos(), 'ok 7000.00 3000.00', 'transferência de R$ 3.000');
SELECT is(pg_temp.pede('a', 'bia', ' '), 'Escreva o motivo', 'sem motivo não');
SELECT is(pg_temp.pede('a', 'bia'), 'ok', 'uma pessoa pede');
SELECT is(pg_temp.pede('a', 'otto'), 'Já existe um pedido para cancelar esta transferência', 'um pedido por vez');
SELECT is(pg_temp.saldos() || ' ' || pg_temp.caixa('a'), '7000.00 3000.00 entrada, saida', 'pedir não muda o saldo');
SELECT is(pg_temp.decide('a', 'bia', true), 'Quem pediu não confirma', 'quem pediu não confirma');
SELECT is(pg_temp.decide('a', 'otto', true), 'Quem fez a transferência não confirma', 'nem quem transferiu, mesmo com alçada');
SELECT is(pg_temp.decide('a', 'fora', true), 'Pedido não encontrado', 'nem quem é de outra empresa');
SELECT is(pg_temp.decide('a', 'ana', true), 'confirmado', 'a analista confirma até R$ 5.000');
SELECT is(pg_temp.saldos(), '10000.00 0.00', 'o saldo volta');
SELECT is(pg_temp.caixa('a'), 'entrada, saida, entrada contrário, saida contrário', 'os lançamentos ficam, com o contrário ao lado');
SELECT is((SELECT string_agg(DISTINCT (private.dia_do_lancamento(m.data_movimentacao) = hoje)::text || ' ' || (m.created_by = ana)::text || ' ' || m.origem, ',') FROM public.movimentacoes m, _fx WHERE m.transferencia_id = pg_temp.id('a') AND m.estorno_de IS NOT NULL), 'true true transferencia', 'com a data de hoje e o nome de quem confirmou');
SELECT is((SELECT count(*)::int FROM public.lancamentos_contabeis l JOIN public.movimentacoes m ON m.id = l.origem_id WHERE m.transferencia_id = pg_temp.id('a')), 0, 'transferência interna segue fora da contabilidade');
SELECT is(pg_temp.decide('a', 'ana', true), 'Este pedido já foi decidido', 'não confirma duas vezes');
SELECT is(pg_temp.pede('a', 'bia'), 'Esta transferência já foi cancelada.', 'nem pede de novo');

-- 2. Alçada, recusa e desistência ----------------------------------------------------------------------------
SELECT is(pg_temp.transfere('b', 8000) || ' ' || pg_temp.pede('b', 'bia'), 'ok ok', 'transferência de R$ 8.000');
SELECT is(pg_temp.decide('b', 'ana', true), 'alcada_insuficiente', 'acima de R$ 5.000 a analista não confirma');
SELECT is(pg_temp.decide('b', 'dora', false), 'Escreva o motivo da recusa', 'recusar pede motivo');
SELECT is(pg_temp.decide('b', 'dora', false, 'a conta está certa'), 'recusado', 'a Diretora recusa');
SELECT is(pg_temp.saldos() || ' ' || pg_temp.caixa('b'), '2000.00 8000.00 entrada, saida', 'e nada muda');
SELECT is(pg_temp.pede('b', 'bia') || ' ' || pg_temp.decide('b', 'bia', false), 'ok cancelado', 'quem pediu desiste');
SELECT is(pg_temp.pede('b', 'bia') || ' ' || pg_temp.decide('b', 'dora', true) || ' ' || pg_temp.saldos(), 'ok confirmado 10000.00 0.00', 'novo pedido, a Diretora confirma');

-- 3. O que não se cancela por aqui ------------------------------------------------------------------------------
SELECT is(pg_temp.transfere('c', 100, false) || ' ' || pg_temp.pede('c', 'bia'), 'ok O dinheiro saiu para fora da empresa. Registre a entrada quando ele voltar.', 'transferência para fora');
SELECT is(pg_temp.transfere('d', 100), 'ok', 'outra transferência');
INSERT INTO public.fechamentos_tributarios (empresa_id, ano, mes, status) SELECT empresa, extract(year FROM hoje)::int, extract(month FROM hoje)::int, 'fechado' FROM _fx;
SELECT is(pg_temp.pede('d', 'bia'), 'O mês do cancelamento está fechado. Reabra em Tributário > Fechamento Mensal.', 'mês fechado');
DELETE FROM public.fechamentos_tributarios f USING _fx WHERE f.empresa_id = empresa;

-- 4. Nada muda por fora ---------------------------------------------------------------------------------------------
SELECT is(pg_temp.api('otto', format('UPDATE public.transferencias SET status = ''cancelado'' WHERE id = %L RETURNING status', pg_temp.id('d'))), 'Transferência feita não muda: peça o cancelamento', 'cancelar direto é recusado');
SELECT ok(pg_temp.api('servico', format('UPDATE public.transferencias SET status = ''cancelado'' WHERE id = %L RETURNING status', pg_temp.id('d'))) ~ 'peça o cancelamento|permission denied', 'até para o servidor');
SELECT is(pg_temp.api('otto', format('UPDATE public.transferencias SET valor = 1 WHERE id = %L RETURNING status', pg_temp.id('d'))), 'Transferência feita não muda: peça o cancelamento', 'o valor também não muda');
SELECT is(pg_temp.api('otto', format('UPDATE public.transferencias SET descricao = ''_t nova'' WHERE id = %L RETURNING ''ok''', pg_temp.id('d'))), 'ok', 'a descrição muda');
SELECT is(pg_temp.api('otto', format('DELETE FROM public.transferencias WHERE id = %L RETURNING ''apagou''', pg_temp.id('d'))), 'permission denied for table transferencias', 'não se exclui');
SELECT is(pg_temp.api('otto', format('UPDATE public.movimentacoes SET valor = 1 WHERE transferencia_id = %L AND tipo = ''saida'' RETURNING ''mudou''', pg_temp.id('d'))), 'Lançamento de transferência não muda nem se exclui: peça o cancelamento da transferência', 'o lançamento não muda de valor');
SELECT is(pg_temp.api('otto', format('UPDATE public.movimentacoes SET deleted_at = now() WHERE transferencia_id = %L AND tipo = ''saida'' RETURNING ''mudou''', pg_temp.id('d'))), 'Lançamento de transferência não muda nem se exclui: peça o cancelamento da transferência', 'nem some');
SELECT is(pg_temp.api('otto', format('UPDATE public.movimentacoes SET observacoes = ''_t'' WHERE transferencia_id = %L AND tipo = ''saida'' RETURNING ''ok''', pg_temp.id('d'))), 'ok', 'a observação muda');
SELECT throws_ok(format('UPDATE public.transferencias SET status = ''concluido'' WHERE id = %L', pg_temp.id('a')), '42501', 'Transferência cancelada não volta: faça outra', 'cancelada não volta, nem por dentro do banco');
SELECT pg_temp.transfere('e', 50, true, (SELECT bia FROM _fx));
SELECT is((SELECT (t.user_id = otto)::text FROM public.transferencias t, _fx WHERE t.id = pg_temp.id('e')), 'true', 'ninguém transfere em nome de outra pessoa');
SELECT is(pg_temp.api('otto', format('INSERT INTO public.transferencias_canceladas (transferencia_id, empresa_id, valor, motivo, pedido_por) SELECT id, empresa_id, valor, ''forjado'', user_id FROM public.transferencias WHERE id = %L RETURNING ''ok''', pg_temp.id('e'))), 'permission denied for table transferencias_canceladas', 'pedido não se grava fora da função');
SELECT is(pg_temp.api('fora', 'SELECT count(*)::text FROM public.transferencias_canceladas'), '0', 'outra empresa não vê os pedidos');
SELECT is(pg_temp.api('ana', 'SELECT count(*)::text FROM public.transferencias_canceladas'), '4', 'o Financeiro da empresa vê todos, com o histórico');

SELECT * FROM finish();
ROLLBACK;
