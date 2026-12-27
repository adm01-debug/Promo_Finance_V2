-- ============================================================
-- pgTAP: funções que gravavam em coluna inexistente, pela porta da API
-- (migrations 20261229110000 a 20261229110200)
--   psql "$DATABASE_URL" -f supabase/tests/sql/funcoes_com_colunas_reais.test.sql
-- Postgres descartável com o esquema de produção, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(20);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS fin, gen_random_uuid() AS empresa, gen_random_uuid() AS forn,
  gen_random_uuid() AS meta, gen_random_uuid() AS c1, repeat('1', 44) AS chave;
INSERT INTO auth.users (id, email) SELECT fin, fin || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, fin, '_t colunas', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT fin, empresa, 'financeiro', true FROM _fx
ON CONFLICT (user_id, empresa_id) DO UPDATE SET role = 'financeiro', ativo = true;
DELETE FROM public.user_roles WHERE user_id = (SELECT fin FROM _fx);
INSERT INTO public.user_roles (user_id, role, is_active) SELECT fin, 'financeiro', true FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT forn, '_t F', '33000167000101', empresa FROM _fx;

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

-- 1. Nota fiscal --------------------------------------------------------------------------------
SELECT is(pg_temp.api('fin', format('SELECT public.salvar_nfe_autorizada(%L, %L, %L)', empresa,
  jsonb_build_object('numero', '1', 'serie', '1', 'chave_acesso', chave, 'valor_total', 100, 'valor_produtos', 100, 'status', 'pendente'),
  '[{"n_item":1,"c_prod":"P1","x_prod":"_t item","ncm":"39269090","cfop":"5102","q_com":1,"v_un_com":100,"v_prod":100}]')), 'ok 1', 'nota autorizada é gravada') FROM _fx;
SELECT is(pg_temp.api('fin', format('SELECT public.salvar_nfe_autorizada(%L, %L, ''[]'')', empresa,
  jsonb_build_object('chave_acesso', chave, 'status', 'autorizada', 'xml_url', 'caminho.xml'))), 'ok 1', 'reenviar a mesma nota atualiza') FROM _fx;
SELECT is((SELECT jsonb_agg(jsonb_build_object('s', n.status, 'x', n.xml_url, 'd', to_jsonb(n) ->> 'updated_at' IS NOT NULL)) FROM public.notas_fiscais n, _fx WHERE n.chave_acesso = chave),
          '[{"s": "autorizada", "x": "caminho.xml", "d": true}]'::jsonb, 'sem duplicar, com situação e arquivo novos');
SELECT is(pg_temp.api('fin', format('SELECT public.registrar_nfe_com_creditos(%L, %L, %L, %L)', empresa,
  jsonb_build_object('numero', '2', 'serie', '1', 'chave_acesso', repeat('2', 44), 'valor_total', 100, 'status', 'autorizada'),
  '[{"tipo_tributo":"CBS","valor_credito":9,"data_origem":"2026-12-01","origem":"xml_destacado"}]',
  '[{"n_item":1,"c_prod":"P1","x_prod":"_t item","ncm":"39269090","cfop":"5102","q_com":1,"v_un_com":100,"v_prod":100,"cst_ibscbs":"000","cclasstrib":"000001","v_bc_ibscbs":100,"v_ibs_uf":0.1,"v_ibs_mun":0,"v_cbs":0.9}]')), 'ok 1', 'nota importada com itens e créditos') FROM _fx;
SELECT is((SELECT n.v_cbs FROM public.notas_fiscais n WHERE n.chave_acesso = repeat('2', 44)), 0.9::numeric, 'totais vêm dos itens');
SELECT is(pg_temp.api('fin', format('SELECT public.cancelar_nfe_estornar_xml_destacado(%L, ''protocolo'', NULL, true)',
  (SELECT id FROM public.notas_fiscais WHERE chave_acesso = repeat('2', 44)))), 'ok 1', 'cancelamento da nota');
SELECT is((SELECT n.status || '/' || c.status FROM public.notas_fiscais n JOIN public.creditos_tributarios c ON c.nota_fiscal_id = n.id WHERE n.chave_acesso = repeat('2', 44)),
          'cancelada/estornado', 'nota cancelada e crédito estornado');

-- 2. Meta financeira ------------------------------------------------------------------------------
SELECT is(pg_temp.api('fin', format('INSERT INTO public.metas_financeiras (id, empresa_id, user_id, titulo, tipo, mes, ano, valor_meta) VALUES (%L, %L, %L, ''_t'', ''receita'', 1, 2031, 10)', meta, empresa, fin)), 'ok 1', 'meta criada') FROM _fx;
SELECT is(pg_temp.api('fin', format('UPDATE public.metas_financeiras SET valor_meta = 20 WHERE id = %L', meta)), 'ok 1', 'meta editada') FROM _fx;

-- 3. Conta duplicada diz qual já existe ----------------------------------------------------------------
CREATE FUNCTION pg_temp.conta(p_id uuid, p_desc text, p_venc date, p_com_forn boolean, p_extra text DEFAULT 'NULL', p_doc text DEFAULT '123') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('fin', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, fornecedor_nome, numero_documento, idempotency_key)
    VALUES (%L, %L, 1234.5, %L, ''pendente'', %L, %L, ''_t F'', %L, %s)', p_id, p_desc, p_venc, empresa, CASE WHEN p_com_forn THEN forn END, p_doc, p_extra)) FROM _fx $$;
\set existe 'Já existe a conta "_t papel", documento 123, de R$ 1.234,50, com vencimento em 10/01/2031 (pendente).'
SELECT is(pg_temp.conta(c1, '_t papel', '2031-01-10', true, '''chave-1'''), 'ok 1', 'primeira conta') FROM _fx;
SELECT is(pg_temp.conta(gen_random_uuid(), '_t igual', '2031-01-10', true), 'DUPLICIDADE_DETECTADA: ' || :'existe', 'igual em tudo');
SELECT is(pg_temp.conta(gen_random_uuid(), '_t mes', '2031-01-20', true), 'DUPLICIDADE_DETECTADA: Mesmo fornecedor, valor e documento no mês. ' || :'existe', 'mesmo documento no mês');
SELECT is(pg_temp.conta(gen_random_uuid(), '_t reenvio', '2031-05-20', true, '''chave-1''', '999'), 'DUPLICIDADE_DETECTADA: Este lançamento já foi enviado antes. ' || :'existe', 'reenvio da mesma chamada');
SELECT is(pg_temp.conta(gen_random_uuid(), '_t outro mês', '2031-02-10', true), 'ok 1', 'outro mês é outra conta');
SELECT is(pg_temp.conta(gen_random_uuid(), '_t sem cadastro', '2031-01-10', false), 'ok 1', 'sem cadastro, a primeira entra');
SELECT is(pg_temp.conta(gen_random_uuid(), '_t repetida', '2031-01-10', false), 'DUPLICIDADE_DETECTADA: Já existe a conta "_t sem cadastro", documento 123, de R$ 1.234,50, com vencimento em 10/01/2031 (pendente).', 'e a repetida é explicada');

-- 4. Código de barras --------------------------------------------------------------------------------------
SELECT is(pg_temp.api('fin', format('UPDATE public.contas_pagar SET codigo_barras = %L WHERE id = %L', repeat('9', 47), c1)), 'ok 1', 'código de barras é salvo') FROM _fx;

-- 5. A recusa só descreve conta que a pessoa pode ver -----------------------------------------------------
CREATE TEMP TABLE _b AS SELECT gen_random_uuid() AS fin2, gen_random_uuid() AS empresa2;
INSERT INTO auth.users (id, email) SELECT fin2, fin2 || '@teste.invalid' FROM _b;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa2, fin2, '_t outra', '11222333000181' FROM _b;
DELETE FROM public.user_empresas WHERE user_id IN (SELECT fin2 FROM _b) OR (user_id = (SELECT fin FROM _fx) AND empresa_id = (SELECT empresa2 FROM _b));
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT fin2, empresa2, 'financeiro', true FROM _b;
DELETE FROM public.user_roles WHERE user_id = (SELECT fin2 FROM _b);
INSERT INTO public.user_roles (user_id, role, is_active) SELECT fin2, 'financeiro', true FROM _b;
ALTER TABLE _fx ADD COLUMN fin2 uuid; UPDATE _fx SET fin2 = (SELECT fin2 FROM _b);
CREATE FUNCTION pg_temp.outro(p_empresa uuid, p_venc date, p_com_forn boolean, p_chave text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('fin2', format('INSERT INTO public.contas_pagar (descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, fornecedor_nome, numero_documento, idempotency_key)
    VALUES (''_t curioso'', 1234.5, %L, ''pendente'', %L, %L, ''_t F'', ''123'', %L)', p_venc, p_empresa, CASE WHEN p_com_forn THEN forn END, p_chave)) FROM _fx $$;
\set calada 'Já existe uma conta com estes dados.'
SELECT is(pg_temp.outro(empresa2, '2031-01-10', false, 'chave-1'), 'DUPLICIDADE_DETECTADA: Este lançamento já foi enviado antes. ' || :'calada', 'reenvio com a chave de outra empresa') FROM _b;
SELECT is(pg_temp.outro(empresa, '2031-01-20', true, NULL), 'DUPLICIDADE_DETECTADA: Mesmo fornecedor, valor e documento no mês. ' || :'calada', 'mesmo documento em empresa sem acesso') FROM _fx;
SELECT is(pg_temp.outro(empresa, '2031-01-10', false, NULL), 'DUPLICIDADE_DETECTADA: ' || :'calada', 'igual em tudo em empresa sem acesso') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
