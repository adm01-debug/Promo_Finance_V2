-- ============================================================
-- pgTAP: o alcance do administrador segue o vínculo (migration 20261229160100)
--   psql "$DATABASE_URL" -f supabase/tests/sql/escopo_do_administrador.test.sql
-- Uma linha de verdade em cada empresa; tudo com o papel da API. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(65);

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
 ('bling_sync_logs', 'tipo, modulo, status, created_by, empresa_id', '''manual'', ''_t'', ''pendente'', {U}, {E}', 'adm'),
 ('categorias', 'nome, tipo, empresa_id', '''_t ''||gen_random_uuid(), ''receita'', {E}', 'adm'),
 ('custom_field_definitions', 'empresa_id, entity_type, name, label', '{E}, ''_t'', ''_t ''||gen_random_uuid(), ''_t''', 'adm'),
 ('custom_field_values', 'definition_id, entity_id', '{def}, gen_random_uuid()', 'adm'),
 ('entregas_obrigacoes', 'empresa_id, obrigacao_id, competencia, prazo', '{E}, ''_t ''||gen_random_uuid(), ''2026-01'', ''2026-01-01''', 'adm'),
 ('overlay_rejeicoes_auditoria', 'catalogo, identificador, campo, motivo, referencia, empresa_id, codigo_rejeicao', '''icms'', ''_t ''||gen_random_uuid(), ''_t'', ''_t'', ''2026-01-01'', {E}, ''_t''', 'fin'),
 ('scim_tokens', 'empresa_id, token_hash, token_prefix, nome, created_by', '{E}, gen_random_uuid()::text, ''_t'', ''_t'', {U}', 'adm'),
 ('portal_cliente_tokens', 'cliente_id, token', '{cli}, gen_random_uuid()::text', 'adm'),
 ('portal_cliente_acessos', 'cliente_id, acao', '{cli}, ''_t''', 'adm'),
 ('sso_sandbox_runs', 'provider_id, created_by, outcome', '{prov}, {U}, ''bloqueado''', 'adm'),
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
SELECT is(pg_temp.grava(tabela, 'B', 'adm'), 'recusado', tabela || ': administrador de outra empresa não grava') FROM _t ORDER BY tabela;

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
SELECT is(pg_temp.api('adm', format('SELECT 1 FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))), 'ok 0', tabela || ': administrador de outra empresa não lê') FROM _t ORDER BY tabela;
SELECT ok(pg_temp.api('adm', format('DELETE FROM public.%I WHERE %s', tabela, pg_temp.da_b(tabela))) IN ('ok 0', 'recusado'), tabela || ': nem apaga') FROM _t ORDER BY tabela;

INSERT INTO public.nfe_eventos (chave_acesso, tipo_evento) SELECT chave, '_t' FROM _m;
INSERT INTO public.tax_audit_trail (user_id, empresa_id, action) SELECT dono, empresa, 'simulated' FROM _m;
SELECT is(pg_temp.api('adm', 'SELECT 1 FROM public.nfe_recebidas'), 'ok 1', 'nota recebida: só a da própria empresa');
SELECT is(pg_temp.api('adm', 'SELECT 1 FROM public.nfe_eventos'), 'ok 1', 'evento da nota: idem');
SELECT is(pg_temp.api('adm', format('SELECT 1 FROM public.tax_audit_trail WHERE empresa_id = %L', b)), 'ok 0', 'trilha fiscal: idem') FROM _fx;
SELECT is(pg_temp.api('adm', format('UPDATE public.nfe_recebidas SET nsu = 9 WHERE empresa_id = %L', b)), 'ok 0', 'e a nota da outra não muda') FROM _fx;

-- 3. Funções ------------------------------------------------------------------------------------
SELECT is(pg_temp.api('adm', format('SELECT public.definir_empresa_padrao(%L)', b)), 'P0001 Empresa inexistente', 'empresa de outro não vira a padrão') FROM _fx;
SELECT is(pg_temp.api('adm', format('SELECT public.definir_empresa_padrao(%L)', a)), 'ok 1', 'a própria, sim') FROM _fx;
SELECT matches(pg_temp.api('adm', format('SELECT public.get_asaas_payment_stats(%L)', b)), 'Acesso negado', 'números do Asaas de outra empresa: recusado') FROM _fx;
SELECT is(pg_temp.api('fin', format('SELECT public.get_asaas_payment_stats(%L)', a)), 'ok 1', 'da própria: responde') FROM _fx;
SELECT is(pg_temp.api('adm', format('SELECT 1 WHERE public.user_role_in_empresa(%L, %L) IS NULL', outro, b)), 'ok 1', 'nem pergunta o papel de alguém em outra empresa') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
