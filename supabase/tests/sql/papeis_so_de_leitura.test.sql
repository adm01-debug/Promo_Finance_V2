-- ============================================================
-- pgTAP: visualizador e contador só leem (migration 20261229160050)
--   psql "$DATABASE_URL" -f supabase/tests/sql/papeis_so_de_leitura.test.sql
-- Tudo com o papel da API. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(57);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS adm, gen_random_uuid() AS fin, gen_random_uuid() AS ope, gen_random_uuid() AS ver, gen_random_uuid() AS con, gen_random_uuid() AS e;
INSERT INTO auth.users (id, email) SELECT u, u || '@teste.invalid' FROM _fx, LATERAL (VALUES (adm), (fin), (ope), (ver), (con)) v(u);
INSERT INTO public.profiles (id, user_id) SELECT u, u FROM _fx, LATERAL (VALUES (adm), (fin), (ope), (ver), (con)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT e, adm, '_t', '11444777000161' FROM _fx;
DELETE FROM public.user_empresas WHERE empresa_id = (SELECT e FROM _fx);
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT u, e, r::public.app_role, true FROM _fx, LATERAL (VALUES (adm, 'admin'), (fin, 'financeiro'), (ope, 'operacional'), (ver, 'visualizador'), (con, 'contador')) v(u, r);
DELETE FROM public.user_roles WHERE user_id IN (SELECT u FROM _fx, LATERAL (VALUES (adm), (fin), (ope), (ver), (con)) v(u));
INSERT INTO public.user_roles (user_id, role, is_active) SELECT u, r::public.app_role, true FROM _fx, LATERAL (VALUES (adm, 'admin'), (fin, 'financeiro'), (ope, 'operacional'), (ver, 'visualizador'), (con, 'contador')) v(u, r);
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

CREATE TEMP TABLE _ids AS SELECT gen_random_uuid() AS lanc, gen_random_uuid() AS origem, gen_random_uuid() AS destino, gen_random_uuid() AS cp;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, agencia, conta, saldo_atual) SELECT origem, e, '_o', '000', '1', '1', 1000 FROM _ids, _fx UNION ALL SELECT destino, e, '_d', '000', '1', '2', 0 FROM _ids, _fx;
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, user_id, empresa_id, status) SELECT cp, '_t', 1, '2031-01-01', fin, e, 'pendente' FROM _ids, _fx;

-- 1. Uma linha em cada tabela; quem só lê vê, mas não insere, não muda e não apaga -----------------------
CREATE TEMP TABLE _t (tabela text PRIMARY KEY, colunas text, valores text, coluna text);
INSERT INTO _t VALUES
 ('categorias', 'nome, tipo, empresa_id', '''_t ''||gen_random_uuid(), ''receita'', {E}', 'nome'),
 ('clientes', 'razao_social, empresa_id, user_id', '''_t'', {E}, {U}', 'razao_social'),
 ('plano_contas', 'codigo, nome, empresa_id', 'left(gen_random_uuid()::text, 8), ''_t'', {E}', 'nome'),
 ('entregas_obrigacoes', 'empresa_id, obrigacao_id, competencia, prazo', '{E}, ''_t ''||gen_random_uuid(), ''2026-01'', ''2026-01-01''', 'competencia'),
 ('custom_field_definitions', 'empresa_id, entity_type, name, label', '{E}, ''_t'', ''_t ''||gen_random_uuid(), ''_t''', 'label'),
 ('budgets', 'company_id, user_id, category', '{E}, {U}, ''_t ''||gen_random_uuid()', 'category');
CREATE FUNCTION pg_temp.insere(p text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO public.%I (%s) SELECT %s', tabela, colunas, replace(replace(valores, '{E}', quote_literal(e) || '::uuid'), '{U}', quote_literal(to_jsonb(f) ->> p_quem) || '::uuid')) FROM _t, _fx f WHERE tabela = p $$;
DO $$ DECLARE r record; BEGIN FOR r IN SELECT tabela FROM _t LOOP EXECUTE pg_temp.insere(r.tabela, 'adm'); END LOOP; END $$;
CREATE FUNCTION pg_temp.onde(p text) RETURNS text LANGUAGE sql AS $$ SELECT CASE p WHEN 'budgets' THEN 'company_id' ELSE 'empresa_id' END || ' = ' || quote_literal(e) FROM _fx $$;
SELECT ok(pg_temp.api('ver', format('SELECT 1 FROM public.%I WHERE %s', tabela, pg_temp.onde(tabela))) NOT IN ('ok 0', 'recusado'), tabela || ': o visualizador lê') FROM _t ORDER BY tabela;
SELECT is(pg_temp.api(q, pg_temp.insere(tabela, q)), 'recusado', tabela || ': ' || q || ' não insere') FROM _t, unnest(ARRAY['ver', 'con']) q ORDER BY tabela, q;
SELECT is(pg_temp.api(q, format('UPDATE public.%I SET %I = %I WHERE %s', tabela, coluna, coluna, pg_temp.onde(tabela))), 'ok 0', tabela || ': ' || q || ' não muda') FROM _t, unnest(ARRAY['ver', 'con']) q ORDER BY tabela, q;
SELECT is(pg_temp.api('ver', format('DELETE FROM public.%I WHERE %s', tabela, pg_temp.onde(tabela))), 'ok 0', tabela || ': o visualizador não apaga') FROM _t ORDER BY tabela;
SELECT is(pg_temp.api('ope', pg_temp.insere(tabela, 'ope')), 'ok 1', tabela || ': o operacional continua inserindo') FROM _t ORDER BY tabela;

-- 2. Dinheiro e comprovante -------------------------------------------------------------------------------------
SELECT is(pg_temp.api('ver', format('INSERT INTO public.transferencias (empresa_id, conta_origem_id, conta_destino_id, valor, data_transferencia) SELECT %L, %L, %L, 10, ''2026-01-01''', e, origem, destino)), 'recusado', 'o visualizador não transfere entre contas') FROM _fx, _ids;
SELECT is((SELECT saldo_atual::int FROM public.contas_bancarias, _ids WHERE id = origem), 1000, 'e o saldo não muda');
INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, nome_arquivo, url, user_id) SELECT 'contas_pagar', cp, e, 'c.pdf', '_t', fin FROM _ids, _fx;
SELECT is(pg_temp.api('ver', format('DELETE FROM public.anexos_financeiros WHERE entidade_id = %L', cp)), 'ok 0', 'nem apaga comprovante') FROM _ids;
SELECT is(pg_temp.api('ver', format('SELECT 1 FROM public.anexos_financeiros WHERE entidade_id = %L', cp)), 'ok 1', 'mas vê') FROM _ids;
SELECT ok(NOT has_table_privilege('authenticated', 'public.asaas_transfers', 'UPDATE') AND NOT has_table_privilege('authenticated', 'public.asaas_transfers', 'INSERT') AND NOT has_table_privilege('authenticated', 'public.asaas_transfers', 'DELETE')
      AND has_table_privilege('service_role', 'public.asaas_transfers', 'UPDATE'), 'transferência do Asaas: só o servidor grava');

-- No projeto real o usuário logado já tem estas permissões; em banco montado do zero, não.
DO $$ BEGIN IF NOT has_table_privilege('authenticated', 'storage.objects', 'UPDATE') OR NOT has_schema_privilege('authenticated', 'storage', 'USAGE') THEN
  GRANT USAGE ON SCHEMA storage TO authenticated; GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated; ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; END IF; END $$;
INSERT INTO storage.objects (bucket_id, name) SELECT 'comprovantes-financeiro', e || '/2026/c.pdf' FROM _fx;
SELECT is(pg_temp.api('fin', 'SELECT 1 FROM storage.objects WHERE bucket_id = ''comprovantes-financeiro'''), 'ok 1', 'comprovante oficial do PIX: a empresa lê');
SELECT is(pg_temp.api('adm', 'UPDATE storage.objects SET name = name WHERE bucket_id = ''comprovantes-financeiro'''), 'ok 0', 'ninguém troca pela tela');
SELECT is(pg_temp.api('adm', format('INSERT INTO storage.objects (bucket_id, name) VALUES (''comprovantes-financeiro'', %L)', e || '/x.pdf')), 'recusado', 'nem envia outro no lugar') FROM _fx;
SELECT is((SELECT count(*)::int FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'comprovante_pix_so_servidor_%' AND permissive = 'RESTRICTIVE'), 3, 'inserir, mudar e apagar: só o servidor');

-- 3. O que é da própria pessoa ------------------------------------------------------------------------------------
INSERT INTO public.saved_filters (user_id, entity_type, name, empresa_id, is_shared) SELECT fin, '_t', '_t meu', e, false FROM _fx;
INSERT INTO public.solicitacoes_lgpd (user_id, user_email, tipo, empresa_id) SELECT ver, 'x@t.invalid', 'acesso', e FROM _fx;
SELECT is(pg_temp.api('ver', format('INSERT INTO public.saved_filters (user_id, entity_type, name, empresa_id) SELECT %L, ''_t'', ''_t dele'', %L', ver, e)), 'ok 1', 'o visualizador salva o próprio filtro') FROM _fx;
SELECT is(pg_temp.api('ver', 'SELECT 1 FROM public.saved_filters WHERE name = ''_t meu'''), 'ok 0', 'e não vê o filtro particular do colega');
SELECT is(pg_temp.api('fin', 'DELETE FROM public.saved_filters WHERE name = ''_t dele'''), 'ok 0', 'nem o colega apaga o dele');
SELECT is(pg_temp.api('ver', 'SELECT 1 FROM public.solicitacoes_lgpd'), 'ok 1', 'cada um vê o próprio pedido de LGPD');
SELECT is(pg_temp.api('fin', 'SELECT 1 FROM public.solicitacoes_lgpd'), 'ok 0', 'o de outra pessoa, só o administrador');
SELECT is(pg_temp.api('adm', 'UPDATE public.solicitacoes_lgpd SET tipo = tipo'), 'ok 1', 'que também responde');

SELECT * FROM finish();
ROLLBACK;
