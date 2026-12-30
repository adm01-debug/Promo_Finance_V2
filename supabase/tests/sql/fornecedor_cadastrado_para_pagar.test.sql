-- ============================================================
-- pgTAP: conta a pagar exige fornecedor cadastrado para pagar
-- (migration 20261229170100_fornecedor_cadastrado_para_pagar.sql)
--
-- Cada passo roda como a API roda: papel `authenticated` (ou `service_role`), com a
-- RLS e as permissões valendo. Superusuário só monta e confere o cenário.
--   psql "$DATABASE_URL" -f supabase/tests/sql/fornecedor_cadastrado_para_pagar.test.sql
-- Postgres descartável com o esquema de produção, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(98);
-- Soma só do próprio dia; a janela de sete dias tem teste próprio (soma_por_recebedor).
INSERT INTO public.parametros_pagamento (chave, valor, motivo) VALUES ('soma_dias', 1, '_t');
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS adm, gen_random_uuid() AS leitor, gen_random_uuid() AS estranho,
       gen_random_uuid() AS empresa, gen_random_uuid() AS outra, gen_random_uuid() AS forn,
       gen_random_uuid() AS imposto, gen_random_uuid() AS servico, gen_random_uuid() AS receita, gen_random_uuid() AS tarifa,
       gen_random_uuid() AS singu_a, gen_random_uuid() AS singu_b;
INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora), (adm), (leitor), (estranho)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, lanca, '_t forn', '11444777000161' FROM _fx UNION ALL SELECT outra, estranho, '_t outra', '11222333000181' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, e, r::public.app_role, true
  FROM _fx, LATERAL (VALUES (lanca, empresa, 'financeiro'), (analista, empresa, 'financeiro'), (diretora, empresa, 'financeiro'),
                            (adm, empresa, 'admin'), (leitor, empresa, 'visualizador'), (estranho, outra, 'financeiro')) v(u, e, r)
ON CONFLICT (user_id, empresa_id) DO UPDATE SET role = EXCLUDED.role, ativo = true;
-- O primeiro usuário de um banco vazio nasce administrador: aqui cada um tem só o papel do teste.
DELETE FROM public.user_roles WHERE user_id IN (SELECT u FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora), (adm), (leitor), (estranho)) v(u));
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, r::public.app_role, true
  FROM _fx, LATERAL (VALUES (lanca, 'financeiro'), (analista, 'financeiro'), (diretora, 'financeiro'), (adm, 'admin'),
                            (leitor, 'visualizador'), (estranho, 'financeiro')) v(u, r) ON CONFLICT DO NOTHING;
UPDATE public.user_empresas SET ativo = false WHERE user_id = (SELECT estranho FROM _fx) AND empresa_id <> (SELECT outra FROM _fx);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT forn, 'Tintas Boa Vista Ltda', '33000167000101', empresa FROM _fx;
INSERT INTO public.categorias (id, nome, tipo, empresa_id)
SELECT imposto, '_t Impostos', 'despesa', empresa FROM _fx UNION ALL SELECT servico, '_t Serviços', 'despesa', empresa FROM _fx
UNION ALL SELECT receita, '_t Vendas', 'receita', empresa FROM _fx UNION ALL SELECT tarifa, '_t Tarifas', 'despesa', empresa FROM _fx;
INSERT INTO public.exigencia_fornecedor_registro (tipo, categoria_id, ligado)
SELECT t, tarifa, true FROM _fx, (VALUES ('isencao'), ('sem_aprovacao')) v(t);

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
CREATE FUNCTION pg_temp.id(p_nome text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p_nome $$;
-- Conta nova pela API: nome e documento digitados, ou o fornecedor cadastrado.
CREATE FUNCTION pg_temp.conta(p_nome text, p_valor numeric, p_quem_recebe text, p_doc text, p_venc date, p_cat uuid DEFAULT NULL, p_forn uuid DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  INSERT INTO _c (nome) VALUES (p_nome) RETURNING id INTO v;
  RETURN pg_temp.api('lanca', format(
    'INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_nome, fornecedor_documento, categoria_id, fornecedor_id, numero_documento)
     VALUES (%L, %L, %s, %L, ''pendente'', %L, %L, %L, %L, %L, %L)',
    v, '_t ' || p_nome, p_valor, p_venc, (SELECT empresa FROM _fx), p_quem_recebe, p_doc, p_cat, p_forn, p_nome));
END $$;
CREATE FUNCTION pg_temp.muda(p_quem text, p_nome text, p_set text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('UPDATE public.contas_pagar SET %s WHERE id = %L', p_set, pg_temp.id(p_nome))) $$;
CREATE FUNCTION pg_temp.paga(p_nome text, p_quem text DEFAULT 'lanca') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.muda(p_quem, p_nome, 'status = ''pago'', valor_pago = valor') $$;
CREATE FUNCTION pg_temp.pede(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('lanca', format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por) SELECT %L, %L, %L', pg_temp.id(p_nome), lanca, lanca)) FROM _fx $$;
CREATE FUNCTION pg_temp.sol(p_nome text) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.id(p_nome) ORDER BY solicitado_em DESC, created_at DESC, id DESC LIMIT 1 $$;
CREATE FUNCTION pg_temp.aprova(p_quem text, p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.aprovar_solicitacao_pagamento(%L)', pg_temp.sol(p_nome))) $$;
CREATE FUNCTION pg_temp.regra(p_quem text, p_tipo text, p_ligado boolean, p_cat uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.definir_exigencia_fornecedor(%L, %L, %L, ''_t motivo'')', p_tipo, p_ligado, p_cat)) $$;
-- Valor devolvido por uma função chamada como a API chama.
CREATE TEMP TABLE _v (j jsonb); GRANT ALL ON _v TO authenticated;
CREATE FUNCTION pg_temp.valor(p_quem text, p_sql text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r text; j jsonb;
BEGIN
  DELETE FROM _v; r := pg_temp.api(p_quem, 'INSERT INTO _v SELECT to_jsonb(' || p_sql || ')');
  IF r <> 'ok 1' THEN RETURN to_jsonb(r); END IF;
  SELECT _v.j INTO j FROM _v; RETURN j;
END $$;
-- Pedido, aprovação do analista e pagamento, na ordem da tela.
CREATE FUNCTION pg_temp.fluxo(p_nome text, p_quem text DEFAULT 'analista') RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN
  PERFORM pg_temp.pede(p_nome); r := pg_temp.aprova(p_quem, p_nome);
  RETURN CASE WHEN r = 'ok 1' THEN pg_temp.paga(p_nome) ELSE r END;
END $$;
\set recusa '''Pagamento a fornecedor exige aprovação na alçada'''
\set exige '''Pagamento exige aprovação na alçada'''
\set acima '''Pagamento acima da alçada exige aprovação'''

-- 1. Dividir o pagamento em contas sem cadastro não escapa da alçada ------------------------------
SELECT pg_temp.conta('a1', 4900, 'Gráfica São José Ltda', NULL, '2031-01-10');
SELECT pg_temp.conta('a2', 4900, 'GRAFICA SAO JOSE', NULL, '2031-01-11');
SELECT is(pg_temp.paga('a1'), :recusa, 'fornecedor digitado de R$ 4.900 pede aprovação, como o cadastrado');
SELECT is(pg_temp.fluxo('a1'), 'ok 1', 'aprovada pelo analista, é paga');
SELECT is(pg_temp.paga('a2'), :recusa, 'a segunda soma com ela, pelo nome digitado');
SELECT is(pg_temp.valor('lanca', format('public.situacao_aprovacao_conta(%L)', pg_temp.id('a2'))) - '{limite_analista,somam,eu_pedi,libera_em,titular_ausente,substitutos,assinaturas}'::text[],
          '{"exige": true, "liberada": false, "valor_na_alcada": 9800, "cadastro": "avisar"}'::jsonb, 'a tela recebe o motivo');
SELECT is(pg_temp.pede('a2'), 'ok 1', 'pedido de aprovação');
SELECT is(pg_temp.aprova('analista', 'a2'), 'alcada_insuficiente', 'o analista não aprova a soma');
SELECT is(pg_temp.aprova('diretora', 'a2'), 'ok 1', 'a diretora aprova');
SELECT is(pg_temp.paga('a2'), 'ok 1', 'e a conta é paga');

SELECT pg_temp.conta('b1', 3000, 'Nome Um', '12.345.678/0001-95', '2031-01-12');
SELECT pg_temp.conta('b2', 3000, 'Nome Dois', '12345678000195', '2031-01-13');
SELECT is(pg_temp.fluxo('b1'), 'ok 1', 'documento digitado, primeira conta');
SELECT is(pg_temp.fluxo('b2'), 'alcada_insuficiente', 'mesmo documento com outro nome também soma');
SELECT pg_temp.conta('l1', 3000, 'Letra Um', '12.ABC.345/01DE-35', '2031-01-13');
SELECT pg_temp.conta('l2', 3000, 'Letra Dois', '12abc34501de35', '2031-01-13');
SELECT pg_temp.conta('l3', 3000, 'Letra Tres', '12XYZ34501DE35', '2031-01-13');
SELECT is(pg_temp.fluxo('l1'), 'alcada_insuficiente', 'CNPJ com letras soma do mesmo jeito');
SELECT is(pg_temp.fluxo('l3'), 'ok 1', 'e não se confunde com outro de mesmos números');
SELECT pg_temp.conta('c1', 3000, 'Tintas Boa Vista', NULL, '2031-01-14');
SELECT pg_temp.conta('c2', 3000, NULL, NULL, '2031-01-14', NULL, forn) FROM _fx;
SELECT is(pg_temp.fluxo('c1'), 'alcada_insuficiente', 'digitada soma com a do fornecedor cadastrado de mesmo nome');
SELECT pg_temp.pede('c2');
SELECT is(pg_temp.aprova('analista', 'c2'), 'alcada_insuficiente', 'e a do cadastrado soma com a digitada');
SELECT pg_temp.conta('d1', 3000, 'Oficina Norte', NULL, '2031-01-15');
SELECT pg_temp.conta('d2', 3000, 'Oficina Sul', NULL, '2031-01-15');
SELECT is(pg_temp.fluxo('d1'), 'ok 1', 'nomes diferentes não somam');
SELECT is(pg_temp.fluxo('d2'), 'ok 1', 'cada um na sua');
SELECT pg_temp.conta('n1', 3000, NULL, NULL, '2031-01-16');
SELECT pg_temp.conta('n2', 3000, NULL, NULL, '2031-01-16');
SELECT is(pg_temp.fluxo('n1'), 'alcada_insuficiente', 'contas sem nome nem documento somam entre si');
SELECT pg_temp.conta('g1', 8000, 'Locadora Oeste', NULL, '2031-01-17');
SELECT pg_temp.pede('g1');
SELECT is(pg_temp.aprova('analista', 'g1'), 'alcada_insuficiente', 'R$ 8.000 sem cadastro: o analista não aprova');
SELECT is(pg_temp.aprova('diretora', 'g1'), 'ok 1', 'a diretora aprova');
SELECT is(pg_temp.paga('g1', 'servico'), 'ok 1', 'e a chave de serviço segue a mesma regra');

-- O mesmo fornecedor escrito de outro jeito. Cada par vence em um dia só dele.
CREATE TEMP TABLE _pares (n int, a text, da text, b text, db text, soma boolean, o_que text);
INSERT INTO _pares VALUES
  (1, 'BoaVista Papéis', NULL, 'Boa Vista Papéis Ltda', NULL, true, 'nome junto e separado'),
  (2, 'J.B. Silva', NULL, 'JB Silva ME', NULL, true, 'sigla com e sem ponto'),
  (3, 'Gráfica Açaí', NULL, 'Gra' || U&'\0301' || 'fica Ac' || U&'\0327' || 'ai' || U&'\0301', NULL, true, 'acento solto da letra, colado de PDF'),
  (4, 'Zero Um', '01.222.333/0001-81', 'Zero Dois', '1222333000181', true, 'CNPJ sem o zero da frente'),
  (5, 'Tintas Boa Vista', NULL, 'Outro Nome Qualquer', '33.000.167/0001-01', true, 'um com o nome, outro com o CNPJ do mesmo cadastro'),
  (6, 'Outro Nome Aqui', '33000167000101', 'Apelido das Tintas', NULL, true, 'um com o CNPJ, outro com o nome fantasia do cadastro'),
  (7, 'Matriz Azul', '11.222.333/0001-81', 'Filial Verde', '11.222.333/0002-62', true, 'filial soma com a matriz'),
  (8, 'Ana Lima', NULL, 'Ana Lins', NULL, false, 'nomes parecidos não se misturam');
UPDATE public.fornecedores SET nome_fantasia = 'Apelido das Tintas' WHERE id = (SELECT forn FROM _fx);
SELECT pg_temp.conta('pa' || n, 3000, a, da, '2031-05-01'::date + n), pg_temp.conta('pb' || n, 3000, b, db, '2031-05-01'::date + n) FROM _pares;
SELECT is((pg_temp.valor('lanca', format('public.situacao_aprovacao_conta(%L)', pg_temp.id('pb' || n))) ->> 'valor_na_alcada')::numeric,
          CASE WHEN soma THEN 6000 ELSE 3000 END::numeric, o_que) FROM _pares ORDER BY n;

-- 2. Quem recebe não troca depois da aprovação nem do pagamento --------------------------------------
SELECT pg_temp.conta('h1', 7000, 'Marcenaria Leste', NULL, '2031-01-18');
SELECT pg_temp.pede('h1');
SELECT pg_temp.aprova('diretora', 'h1');
SELECT is(pg_temp.muda('lanca', 'h1', 'fornecedor_nome = ''Outra Pessoa'', status = ''pago'', valor_pago = valor'),
          'O fornecedor muda antes do pagamento, com nova aprovação', 'trocar o nome e pagar junto é recusado');
SELECT is(pg_temp.muda('lanca', 'h1', 'fornecedor_nome = ''Outra Pessoa'''), 'ok 1', 'trocar antes de pagar é permitido');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('h1')), 'rejeitado', 'e pede nova aprovação');
SELECT is(pg_temp.paga('h1'), :recusa, 'a aprovação anterior não vale');
SELECT is(pg_temp.muda('lanca', 'a1', 'fornecedor_nome = ''Outro Nome'''), 'O fornecedor de conta com pagamento não muda', 'nome de conta paga não muda');
SELECT is(pg_temp.muda('lanca', 'a1', 'fornecedor_documento = ''11222333000181'''), 'O fornecedor de conta com pagamento não muda', 'nem o documento');
SELECT is(pg_temp.muda('lanca', 'a1', 'fornecedor_nome = ''GRÁFICA SÃO JOSÉ'''), 'ok 1', 'corrigir só acento ou caixa é permitido');

-- 3. O administrador cuida da lista de categorias -------------------------------------------------------
SELECT is(pg_temp.regra('lanca', 'isencao', true, imposto), 'Só o administrador muda esta regra', 'financeiro não muda a lista') FROM _fx;
SELECT matches(pg_temp.regra('servico', 'bloqueio', true, NULL), 'permission denied|Só o administrador', 'nem a chave de serviço');
SELECT is(pg_temp.regra('adm', 'isencao', true, receita), 'Categoria de despesa não encontrada', 'categoria de receita não entra') FROM _fx;
SELECT is(pg_temp.regra('adm', 'isencao', true, NULL), 'Informe a categoria para a isenção, e nenhuma para o bloqueio', 'isenção sem categoria é recusada');
SELECT is(pg_temp.regra('adm', 'isencao', true, imposto), 'ok 1', 'administrador dispensa a categoria') FROM _fx;
SELECT is(pg_temp.regra('adm', 'isencao', true, imposto), 'ok 1', 'repetir não dá erro') FROM _fx;
SELECT is((SELECT jsonb_agg(jsonb_build_object('quem', r.alterado_por = f.adm, 'quando', r.alterado_em IS NOT NULL, 'ligado', r.ligado, 'motivo', r.motivo))
             FROM public.exigencia_fornecedor_registro r, _fx f WHERE r.categoria_id = f.imposto),
          '[{"quem": true, "quando": true, "ligado": true, "motivo": "_t motivo"}]'::jsonb, 'uma linha, com quem mudou e quando');
SELECT is(pg_temp.api('adm', 'UPDATE public.exigencia_fornecedor_registro SET alterado_por = NULL'), 'permission denied for table exigencia_fornecedor_registro', 'o histórico não se altera');
SELECT is(pg_temp.api('adm', 'DELETE FROM public.exigencia_fornecedor_registro'), 'permission denied for table exigencia_fornecedor_registro', 'nem se apaga');
SELECT is(pg_temp.api('servico', 'INSERT INTO public.exigencia_fornecedor_registro (tipo, ligado) VALUES (''bloqueio'', true)'), 'permission denied for table exigencia_fornecedor_registro', 'nem pela chave de serviço');
SELECT is(pg_temp.api('lanca', format('SELECT 1 FROM public.exigencia_fornecedor_registro WHERE categoria_id = %L', imposto)), 'ok 1', 'o financeiro lê a lista') FROM _fx;
SELECT is(pg_temp.api('leitor', 'SELECT 1 FROM public.exigencia_fornecedor_registro'), 'ok 0', 'quem só visualiza não lê');

-- 4. Aviso e dispensa -----------------------------------------------------------------------------------------
SELECT is((SELECT jsonb_agg(jsonb_build_object('s', p.situacao, 'v', p.valor_pago, 'n', p.fornecedor_nome, 'q', p.pago_por = f.lanca))
             FROM public.pagamentos_sem_cadastro p, _fx f WHERE p.conta_pagar_id = pg_temp.id('a1')),
          '[{"s": "avisado", "v": 4900, "n": "Gráfica São José Ltda", "q": true}]'::jsonb, 'pagamento sem cadastro fica registrado, com quem pagou');
SELECT pg_temp.conta('t1', 3000, 'Receita Federal', NULL, '2031-02-01', imposto) FROM _fx;
SELECT pg_temp.conta('t2', 3000, 'Receita Federal', NULL, '2031-02-02', imposto) FROM _fx;
SELECT is(pg_temp.valor('lanca', format('public.situacao_aprovacao_conta(%L)', pg_temp.id('t1'))) ->> 'cadastro', 'isento', 'tributo não pede cadastro');
SELECT is(pg_temp.paga('t1'), :exige, 'mas pede aprovação, também até R$ 5.000');
SELECT is(pg_temp.aprova('lanca', 't1'), 'solicitacao_nao_pendente', 'sem pedido não há o que aprovar');
SELECT pg_temp.pede('t1');
SELECT is(pg_temp.aprova('lanca', 't1'), 'autoaprovacao_nao_permitida', 'quem lançou não aprova o próprio lançamento');
SELECT is(pg_temp.aprova('analista', 't1'), 'ok 1', 'o analista aprova');
SELECT is(pg_temp.paga('t1'), 'ok 1', 'e é pago');
SELECT is((SELECT situacao || '/' || sem_aprovacao FROM public.pagamentos_sem_cadastro WHERE conta_pagar_id = pg_temp.id('t1')), 'isento/false', 'registrado como dispensado do cadastro, com aprovação');
SELECT is(pg_temp.fluxo('t2'), 'alcada_insuficiente', 'dispensa do cadastro não dispensa a soma do dia');
SELECT pg_temp.conta('dv', 800, 'Cliente Um', NULL, '2031-02-19');
INSERT INTO public.devolucoes_sinal (empresa_id, valor, motivo, conta_pagar_id, criado_por) SELECT empresa, 800, '_t', pg_temp.id('dv'), lanca FROM _fx;
SELECT is(pg_temp.paga('dv'), :exige, 'devolução ao cliente abaixo do limite também pede aprovação');
SELECT is(pg_temp.fluxo('dv'), 'ok 1', 'e o analista basta');
-- A tarifa bancária é a única paga sem aprovação, até o limite.
SELECT pg_temp.conta('tb1', 3000, 'Banco Inter', NULL, '2031-02-20', tarifa) FROM _fx;
SELECT pg_temp.conta('tb2', 3000, 'Banco Inter', NULL, '2031-02-21', tarifa) FROM _fx;
SELECT is(pg_temp.paga('tb1'), 'ok 1', 'tarifa bancária é paga sem aprovação');
SELECT is((SELECT situacao || '/' || sem_aprovacao FROM public.pagamentos_sem_cadastro WHERE conta_pagar_id = pg_temp.id('tb1')), 'isento/true', 'e fica registrada como paga sem aprovação');
SELECT is(pg_temp.paga('tb2'), :acima, 'acima do limite, na soma do dia, segue com a Diretora');
SELECT pg_temp.conta('td' || n, 4900, 'Tarifa ' || chr(64 + n), NULL, '2031-02-24', tarifa) FROM _fx, generate_series(1, 4) n;
SELECT is((SELECT string_agg(pg_temp.paga('td' || n), '|' ORDER BY n) FROM generate_series(1, 4) n), array_to_string(array_fill(:acima::text, ARRAY[4]), '|'), 'dividir em nomes não livra: as tarifas do dia somam juntas');
SELECT pg_temp.conta('te1', 900, 'Tintas Boa Vista', NULL, '2031-02-25', tarifa), pg_temp.conta('te2', 900, 'Banco Qualquer', '33.000.167/0001-01', '2031-02-26', tarifa) FROM _fx;
SELECT is(pg_temp.paga('te1') || pg_temp.paga('te2'), :exige::text || :exige::text, 'tarifa com o nome ou o CNPJ de fornecedor cadastrado pede aprovação');
SELECT pg_temp.conta('tb3', 900, 'Prefeitura Velha', NULL, '2031-02-22', imposto) FROM _fx;
SELECT is(pg_temp.muda('lanca', 'tb3', format('categoria_id = %L', tarifa)) || pg_temp.paga('tb3'), 'ok 1' || :exige, 'trocar de imposto para tarifa depois de lançar não livra da aprovação') FROM _fx;
SELECT pg_temp.conta('tb4', 900, NULL, NULL, '2031-02-23', tarifa, forn) FROM _fx;
SELECT is(pg_temp.paga('tb4'), :recusa, 'nem a categoria de tarifa em conta de fornecedor cadastrado');
SELECT is(pg_temp.regra('adm', 'sem_aprovacao', true, servico), 'Informe a categoria para a isenção, e nenhuma para o bloqueio', 'nenhuma tela põe outra categoria sem aprovação') FROM _fx;
SELECT is(pg_temp.api('lanca', format('UPDATE public.categorias SET nome = ''Diversos'' WHERE id = %L', tarifa)), 'Só o administrador muda categoria dispensada de fornecedor', 'nem o financeiro renomeia a de tarifa') FROM _fx;
SELECT is(pg_temp.api('lanca', 'DELETE FROM public.pagamentos_sem_cadastro'), 'permission denied for table pagamentos_sem_cadastro', 'o registro de pagamentos não se apaga');
SELECT is(pg_temp.api('estranho', 'SELECT 1 FROM public.pagamentos_sem_cadastro'), 'ok 0', 'outra empresa não vê');

-- Trocar a categoria depois de lançar não é caminho para pagar sem aprovação.
SELECT pg_temp.conta('v1', 900, 'Limpadora Sol', NULL, '2031-02-10', servico) FROM _fx;
SELECT is(pg_temp.muda('lanca', 'v1', format('categoria_id = %L, status = ''pago'', valor_pago = valor', imposto)),
          'A categoria muda antes do pagamento, com nova aprovação', 'trocar a categoria e pagar junto é recusado') FROM _fx;
SELECT pg_temp.pede('v1');
SELECT pg_temp.aprova('analista', 'v1');
SELECT is(pg_temp.muda('lanca', 'v1', format('categoria_id = %L', imposto)), 'ok 1', 'trocar antes de pagar é permitido') FROM _fx;
SELECT is((SELECT motivo_rejeicao FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('v1')), 'A categoria da conta mudou depois do pedido de aprovação: peça nova aprovação.', 'a aprovação anterior cai, com o motivo');
SELECT is(pg_temp.paga('v1'), :exige, 'e a conta não é paga sem outra');
SELECT is(pg_temp.muda('lanca', 'v1', format('categoria_id = %L', servico)) || pg_temp.muda('lanca', 'v1', format('categoria_id = %L', imposto)) || pg_temp.paga('v1'), 'ok 1ok 1' || :exige, 'ir e voltar também não livra') FROM _fx;
SELECT is(pg_temp.fluxo('v1'), 'ok 1', 'com nova aprovação, paga');
SELECT pg_temp.conta('v2', 900, 'Limpadora Lua', NULL, '2031-02-11', servico) FROM _fx;
SELECT pg_temp.pede('v2');
SELECT pg_temp.aprova('analista', 'v2');
SELECT is(pg_temp.muda('lanca', 'v2', 'categoria_id = NULL') || pg_temp.paga('v2'), 'ok 1ok 1', 'troca entre categorias comuns mantém a aprovação');
SELECT is(pg_temp.api('lanca', format('UPDATE public.categorias SET nome = ''Fornecedores'' WHERE id = %L', imposto)), 'Só o administrador muda categoria dispensada de fornecedor', 'financeiro não renomeia categoria dispensada') FROM _fx;
SELECT is(pg_temp.api('servico', format('UPDATE public.categorias SET nome = ''Fornecedores'' WHERE id = %L', imposto)), 'Só o administrador muda categoria dispensada de fornecedor', 'nem a chave de serviço') FROM _fx;
SELECT is(pg_temp.api('lanca', format('UPDATE public.categorias SET nome = ''_t Serviços gerais'' WHERE id = %L', servico)), 'ok 1', 'categoria comum ele renomeia') FROM _fx;
SELECT is(pg_temp.api('adm', format('UPDATE public.categorias SET nome = ''_t Impostos e taxas'' WHERE id = %L', imposto)), 'ok 1', 'e o administrador, qualquer uma') FROM _fx;

-- 5. Bloqueio: nasce desligado -----------------------------------------------------------------------------------
SELECT pg_temp.conta('k1', 100, 'Papelaria Central', NULL, '2031-03-01', servico) FROM _fx;
SELECT is(pg_temp.regra('adm', 'bloqueio', true, NULL), 'ok 1', 'administrador liga o bloqueio');
SELECT pg_temp.pede('k1');
SELECT pg_temp.aprova('analista', 'k1');
SELECT is(pg_temp.paga('k1'), 'Pagamento exige fornecedor cadastrado', 'aprovada, mas sem cadastro, não paga');
SELECT is(pg_temp.paga('k1', 'servico'), 'Pagamento exige fornecedor cadastrado', 'nem pela chave de serviço');
SELECT pg_temp.conta('t3', 50, 'Prefeitura', NULL, '2031-03-02', imposto) FROM _fx;
SELECT is(pg_temp.fluxo('t3'), 'ok 1', 'categoria dispensada do cadastro segue pagando');
SELECT is(pg_temp.muda('lanca', 'k1', format('fornecedor_id = %L', forn)), 'ok 1', 'escolhido o fornecedor') FROM _fx;
SELECT pg_temp.pede('k1');
SELECT pg_temp.aprova('diretora', 'k1');
SELECT is(pg_temp.paga('k1'), 'ok 1', 'e aprovado, paga');
SELECT is((SELECT count(*)::int FROM public.pagamentos_sem_cadastro WHERE conta_pagar_id = pg_temp.id('k1')), 0, 'sem registro de aviso');
SELECT pg_temp.regra('adm', 'bloqueio', false, NULL);

-- 6. Fornecedor que veio do Singu -------------------------------------------------------------------------------------
SELECT is(pg_temp.valor('lanca', format('public.buscar_fornecedor_do_singu(%L, ''tintas'')', empresa)), '{"recebido": false, "itens": []}'::jsonb, 'a tela sabe que a lista do Singu não chegou') FROM _fx;
INSERT INTO public.espelho_empresas (empresa_id, source_id, papel, nome, cnpj_cpf, cidade, estado)
SELECT outra, singu_a, 'fornecedor', 'Tintas Boa Vista', '33.000.167/0001-01', 'Campinas', 'SP' FROM _fx
UNION ALL SELECT outra, singu_b, 'fornecedor', 'Embalagens Aurora', '60746948000112', 'Santos', 'SP' FROM _fx
UNION ALL SELECT outra, gen_random_uuid(), 'cliente', 'Embalagens Cliente', NULL, NULL, NULL FROM _fx;
SELECT is(pg_temp.valor('lanca', format('public.buscar_fornecedor_do_singu(%L, ''EMBALAGENS'')', empresa)) #>> '{itens,0,nome}', 'Embalagens Aurora', 'busca por nome traz só fornecedor') FROM _fx;
SELECT is(jsonb_array_length(pg_temp.valor('lanca', format('public.buscar_fornecedor_do_singu(%L, ''60.746'')', empresa)) -> 'itens'), 1, 'busca por CNPJ') FROM _fx;
SELECT is(pg_temp.valor('estranho', format('public.buscar_fornecedor_do_singu(%L, ''tintas'')', empresa)), '"sem_permissao"'::jsonb, 'só na empresa da pessoa') FROM _fx;
SELECT is((pg_temp.valor('lanca', format('public.usar_fornecedor_do_singu(%L, %L)', empresa, singu_a)) #>> '{}')::uuid, forn, 'mesmo CNPJ: usa o que já existe, sem duplicar') FROM _fx;
SELECT is((SELECT f.singu_empresa_id FROM public.fornecedores f, _fx WHERE f.id = forn), (SELECT singu_a FROM _fx), 'e guarda o vínculo com o Singu');
SELECT is(pg_temp.valor('lanca', format('public.usar_fornecedor_do_singu(%L, %L)', empresa, singu_b)),
          pg_temp.valor('lanca', format('public.usar_fornecedor_do_singu(%L, %L)', empresa, singu_b)), 'escolher de novo devolve o mesmo') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.fornecedores f, _fx WHERE f.singu_empresa_id = singu_b), 1, 'uma referência só');

INSERT INTO public.espelho_empresas (empresa_id, source_id, papel, nome, cnpj_cpf) SELECT outra, u, 'fornecedor', n, d
  FROM _fx, (VALUES ('00000000-0000-4000-8000-00000000e001'::uuid, 'Fábrica Nova', '44.555.666/0001-81'), ('00000000-0000-4000-8000-00000000e002', 'Fábrica Nova (repetida)', '44555666000181')) v(u, n, d);
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id, ativo, deleted_at)
SELECT '00000000-0000-4000-8000-00000000f001', 'Fábrica Nova antiga', '44555666000181', empresa, false, now() FROM _fx;
SELECT is(pg_temp.valor('lanca', format('public.usar_fornecedor_do_singu(%L, ''00000000-0000-4000-8000-00000000e001'')', empresa)), '"00000000-0000-4000-8000-00000000f001"'::jsonb, 'cadastro igual na lixeira é o que volta') FROM _fx;
SELECT is((SELECT deleted_at IS NULL AND ativo AND singu_empresa_id = '00000000-0000-4000-8000-00000000e001' FROM public.fornecedores WHERE id = '00000000-0000-4000-8000-00000000f001'), true, 'em uso, ativo e ligado ao Singu');
SELECT is(pg_temp.valor('lanca', format('public.usar_fornecedor_do_singu(%L, ''00000000-0000-4000-8000-00000000e002'')', empresa)), '"00000000-0000-4000-8000-00000000f001"'::jsonb, 'empresa repetida no Singu, mesmo CNPJ: o mesmo fornecedor') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
