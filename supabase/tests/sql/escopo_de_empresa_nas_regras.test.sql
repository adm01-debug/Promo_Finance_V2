-- ============================================================
-- pgTAP: escopo de empresa nas regras de acesso (migration 20261229160000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/escopo_de_empresa_nas_regras.test.sql
-- Uma linha de verdade em cada empresa; tudo com o papel da API. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(90);

-- adm, fin e ver são só da empresa A. "saiu" trabalhou na B e perdeu o acesso.
CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS adm, gen_random_uuid() AS fin, gen_random_uuid() AS ver, gen_random_uuid() AS saiu, gen_random_uuid() AS outro,
  gen_random_uuid() AS a, gen_random_uuid() AS b;
INSERT INTO auth.users (id, email) SELECT u, u || '@teste.invalid' FROM _fx, LATERAL (VALUES (adm), (fin), (ver), (saiu), (outro)) v(u);
INSERT INTO public.profiles (id, user_id) SELECT u, u FROM _fx, LATERAL (VALUES (adm), (fin), (ver), (saiu), (outro)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT a, adm, '_t A', '11444777000161' FROM _fx UNION ALL SELECT b, outro, '_t B', '11222333000181' FROM _fx;
DELETE FROM public.user_empresas WHERE user_id IN (SELECT u FROM _fx, LATERAL (VALUES (adm), (fin), (ver), (saiu), (outro)) v(u));
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT u, e, r::public.app_role, atv
  FROM _fx, LATERAL (VALUES (adm, a, 'admin', true), (fin, a, 'financeiro', true), (ver, a, 'visualizador', true), (saiu, a, 'financeiro', true), (saiu, b, 'financeiro', false), (outro, b, 'admin', true)) v(u, e, r, atv);
DELETE FROM public.user_roles WHERE user_id IN (SELECT u FROM _fx, LATERAL (VALUES (adm), (fin), (ver), (saiu), (outro)) v(u));
INSERT INTO public.user_roles (user_id, role, is_active) SELECT u, r::public.app_role, true FROM _fx, LATERAL (VALUES (adm, 'admin'), (fin, 'financeiro'), (ver, 'visualizador'), (saiu, 'financeiro'), (outro, 'admin')) v(u, r);

-- Um comando como a API executa. Devolve "ok <linhas>" ou a mensagem da recusa.
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_uid text := (SELECT to_jsonb(f) ->> p_quem FROM _fx f); v_n int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok ' || v_n;
EXCEPTION WHEN OTHERS THEN
  RETURN CASE WHEN SQLSTATE = '42501' THEN 'recusado' ELSE SQLSTATE || ' ' || SQLERRM END;
END $$;

-- As tabelas-mãe de cada empresa ----------------------------------------------------------------
CREATE TEMP TABLE _m (emp char(1), empresa uuid, dono uuid, cli uuid DEFAULT gen_random_uuid(), cr uuid DEFAULT gen_random_uuid(), cp uuid DEFAULT gen_random_uuid(),
  banco uuid DEFAULT gen_random_uuid(), sol uuid DEFAULT gen_random_uuid(), filtro uuid DEFAULT gen_random_uuid(), def uuid DEFAULT gen_random_uuid(), prov uuid DEFAULT gen_random_uuid(), chave text);
INSERT INTO _m (emp, empresa, dono, chave) SELECT 'A', a, fin, repeat('1', 44) FROM _fx UNION ALL SELECT 'B', b, saiu, repeat('2', 44) FROM _fx;
INSERT INTO public.clientes (id, user_id, empresa_id, razao_social) SELECT cli, dono, empresa, '_t' FROM _m;
INSERT INTO public.contas_receber (id, descricao, valor, data_vencimento, cliente_id, user_id, empresa_id) SELECT cr, '_t', 1, '2031-01-01', cli, dono, empresa FROM _m;
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, user_id, empresa_id, status) SELECT cp, '_t', 1, '2031-01-01', dono, empresa, 'pendente' FROM _m;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, agencia, conta) SELECT banco, empresa, '_t', '000', '1', '1' FROM _m;
INSERT INTO public.solicitacoes_aprovacao (id, conta_pagar_id, solicitado_por, user_id) SELECT sol, cp, dono, dono FROM _m;
INSERT INTO public.saved_filters (id, user_id, entity_type, name, empresa_id) SELECT filtro, dono, 'contas_pagar', '_t', empresa FROM _m;
INSERT INTO public.custom_field_definitions (id, empresa_id, entity_type, name, label) SELECT def, empresa, 'contas_pagar', '_t', '_t' FROM _m;
INSERT INTO public.sso_providers (id, nome, tipo, empresa_id) SELECT prov, '_t', 'saml', empresa FROM _m;
INSERT INTO public.nfe_recebidas (empresa_id, chave_acesso, cnpj_destinatario, cnpj_emitente, schema_tipo, nsu) SELECT empresa, chave, '33000167000101', '33000167000101', 'resNFe', row_number() OVER () FROM _m;

-- Como se grava uma linha em cada tabela. {E} empresa, {U} quem grava.
CREATE TEMP TABLE _t (tabela text PRIMARY KEY, colunas text, valores text, quem_na_a text);
INSERT INTO _t VALUES
 ('expert_conversations', 'user_id, empresa_id', '{U}, {E}', 'fin'),
 ('kpis_operacionais', 'user_id, nome, empresa_id', '{U}, ''_t'', {E}', 'fin'),
 ('user_filter_presets', 'user_id, name, empresa_id', '{U}, ''_t'', {E}', 'ver'),
 ('extrato_bancario', 'conta_bancaria_id, data, descricao, valor, tipo, user_id', '{banco}, ''2026-01-01'', ''_t'', 1, ''credito'', {U}', 'fin'),
 ('historico_cobrancas_boletos', 'conta_receber_id, tipo_evento, user_id', '{cr}, ''_t'', {U}', 'fin'),
 ('logs_baixa_automatica', 'user_id, conta_receber_id', '{U}, {cr}', 'fin'),
 ('saved_filter_subscriptions', 'user_id, saved_filter_id', '{U}, {filtro}', 'fin'),
 ('budgets', 'company_id, user_id, category', '{E}, {U}, ''_t ''||gen_random_uuid()', 'fin'),
 ('saved_filters', 'user_id, entity_type, name, empresa_id', '{U}, ''_t'', ''_t ''||gen_random_uuid(), {E}', 'fin'),
 ('solicitacoes_lgpd', 'user_id, user_email, tipo, empresa_id', '{U}, ''x@t.invalid'', ''acesso'', {E}', 'ver'),
 ('aprovacao_comentarios', 'solicitacao_id, user_id, comentario', '{sol}, {U}, ''_t''', 'fin');
CREATE FUNCTION pg_temp.linha(p_tabela text, p_emp text, p_quem text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text; m _m%ROWTYPE; BEGIN
  SELECT * INTO m FROM _m WHERE emp = p_emp;
  SELECT format('INSERT INTO public.%I (%s) SELECT %s', tabela, colunas, valores) INTO v FROM _t WHERE tabela = p_tabela;
  v := replace(replace(v, '{E}', quote_literal(m.empresa) || '::uuid'), '{U}', quote_literal((SELECT to_jsonb(f) ->> p_quem FROM _fx f)) || '::uuid');
  RETURN replace(replace(replace(replace(replace(replace(v, '{def}', quote_literal(m.def) || '::uuid'), '{banco}', quote_literal(m.banco) || '::uuid'), '{cr}', quote_literal(m.cr) || '::uuid'),
    '{sol}', quote_literal(m.sol) || '::uuid'), '{filtro}', quote_literal(m.filtro) || '::uuid'), '{cli}', quote_literal(m.cli) || '::uuid') || '' ;
END $$;
CREATE OR REPLACE FUNCTION pg_temp.grava(p_tabela text, p_emp text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, replace(pg_temp.linha(p_tabela, p_emp, p_quem), '{prov}', quote_literal((SELECT prov FROM _m WHERE emp = p_emp)) || '::uuid')) $$;

-- 1. Gravar: só na própria empresa -----------------------------------------------------------------
SELECT is(pg_temp.grava(tabela, 'A', quem_na_a), 'ok 1', tabela || ': grava na própria empresa') FROM _t ORDER BY tabela;
SELECT is(pg_temp.grava(tabela, 'B', 'fin'), 'recusado', tabela || ': financeiro de outra empresa não grava') FROM _t ORDER BY tabela;
SELECT is(pg_temp.grava(tabela, 'B', 'saiu'), 'recusado', tabela || ': quem perdeu o acesso não grava') FROM _t ORDER BY tabela;

-- 2. Ler e apagar: nada da empresa B aparece -------------------------------------------------------
-- As mesmas linhas, agora na B, gravadas pelo servidor em nome de quem depois saiu.
DO $$ DECLARE r record; BEGIN FOR r IN SELECT tabela FROM _t LOOP
  EXECUTE replace(pg_temp.linha(r.tabela, 'B', 'saiu'), '{prov}', quote_literal((SELECT prov FROM _m WHERE emp = 'B')) || '::uuid'); END LOOP; END $$;
CREATE FUNCTION pg_temp.da_b(p_tabela text) RETURNS text LANGUAGE sql AS $$
  SELECT CASE WHEN p_tabela = 'budgets' THEN 'company_id = ' || quote_literal(empresa) WHEN p_tabela = 'custom_field_values' THEN 'definition_id = ' || quote_literal(def)
    WHEN p_tabela = 'extrato_bancario' THEN 'conta_bancaria_id = ' || quote_literal(banco) WHEN p_tabela IN ('historico_cobrancas_boletos', 'logs_baixa_automatica') THEN 'conta_receber_id = ' || quote_literal(cr)
    WHEN p_tabela = 'aprovacao_comentarios' THEN 'solicitacao_id = ' || quote_literal(sol) WHEN p_tabela = 'saved_filter_subscriptions' THEN 'saved_filter_id = ' || quote_literal(filtro)
    WHEN p_tabela LIKE 'portal_cliente%' THEN 'cliente_id = ' || quote_literal(cli) WHEN p_tabela = 'sso_sandbox_runs' THEN 'provider_id = ' || quote_literal(prov)
    ELSE 'empresa_id = ' || quote_literal(empresa) END FROM _m WHERE emp = 'B' $$;
SELECT is(pg_temp.api('fin', format('SELECT 1 FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))), 'ok 0', tabela || ': financeiro de outra empresa não lê') FROM _t ORDER BY tabela;
SELECT ok(pg_temp.api('fin', format('DELETE FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))) IN ('ok 0', 'recusado'), tabela || ': nem apaga') FROM _t ORDER BY tabela;
SELECT is(pg_temp.api('saiu', format('SELECT 1 FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))), 'ok 0', tabela || ': quem perdeu o acesso não lê') FROM _t ORDER BY tabela;
SELECT ok(pg_temp.api('saiu', format('DELETE FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))) IN ('ok 0', 'recusado'), tabela || ': nem apaga') FROM _t ORDER BY tabela;
SELECT is(pg_temp.api('fin', format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por) SELECT %L, %L, %L', (SELECT cp FROM _m WHERE emp = 'B'), fin, fin)), 'recusado', 'ninguém pede aprovação de conta de outra empresa') FROM _fx;

-- 3. Configuração do Asaas e regra fiscal ---------------------------------------------------------------------
INSERT INTO public.asaas_config (empresa_id) SELECT a FROM _fx;
SELECT is(pg_temp.api('ver', 'SELECT 1 FROM public.asaas_config'), 'ok 0', 'quem só visualiza não lê a configuração do Asaas');
SELECT is(pg_temp.api('fin', 'SELECT 1 FROM public.asaas_config'), 'ok 1', 'o financeiro lê');
SELECT is(pg_temp.api('fin', 'UPDATE public.asaas_config SET ativo = false'), 'ok 0', 'mas não muda');
SELECT is(pg_temp.api('adm', 'UPDATE public.asaas_config SET ativo = false'), 'ok 1', 'o administrador muda');
INSERT INTO public.elisao_regras_creditos (codigo, nome, ncm, descricao, tipo_credito, metodologia, fundamento_legal) VALUES ('_t', '_t', '_t', '_t', '_t', '_t', '_t');
SELECT is(pg_temp.api('ver', 'DELETE FROM public.elisao_regras_creditos WHERE ncm = ''_t'''), 'ok 0', 'regra fiscal do grupo: quem só visualiza não apaga');
SELECT is(pg_temp.api('ver', 'SELECT 1 FROM public.elisao_regras_creditos WHERE ncm = ''_t'''), 'ok 1', 'mas lê');

-- 4. Funções ------------------------------------------------------------------------------------
SELECT is(pg_temp.api('ver', format('SELECT 1 WHERE public.user_role_in_empresa(%L, %L) IS NULL', outro, b)), 'ok 1', 'o papel de outra pessoa não é revelado') FROM _fx;
SELECT is(pg_temp.api('ver', format('SELECT 1 WHERE public.user_role_in_empresa(%L, %L) = ''visualizador''', ver, a)), 'ok 1', 'o próprio, sim') FROM _fx;
SELECT is(pg_temp.api('fin', format('UPDATE public.contas_receber SET descricao = ''_t2'', status = ''vencido'' WHERE id = %L', (SELECT cr FROM _m WHERE emp = 'A'))), 'ok 1', 'o título da própria empresa continua mudando');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['public.processar_regua_cobranca(uuid)', 'public.gerar_alertas_pendencias_conciliacao()', 'public.registrar_evento_receber(uuid,text,jsonb)', 'public.get_user_role(uuid)']) f
            WHERE to_regprocedure(f) IS NOT NULL AND (has_function_privilege('authenticated', to_regprocedure(f), 'EXECUTE') OR has_function_privilege('anon', to_regprocedure(f), 'EXECUTE'))), 0, 'versões antigas: só o servidor chama');
SELECT ok(NOT has_function_privilege('anon', 'public.user_role_in_empresa(uuid,uuid)', 'EXECUTE'), 'visitante sem login não pergunta papel');
SELECT is(pg_temp.api('adm', format('SELECT 1 FROM public.budgets WHERE company_id = %L', b)), 'ok 0', 'o administrador segue o vínculo (20261229160100)') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
