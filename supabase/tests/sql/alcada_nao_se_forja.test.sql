-- ============================================================
-- pgTAP: a alçada de pagamento não se forja
-- (migration 20270101190000_e708_alcada_nao_se_forja.sql)
--
-- Cada passo roda como a API roda: papel `authenticated` (ou `service_role`), com a RLS
-- e as permissões valendo. Superusuário só monta e confere o cenário.
--   psql "$DATABASE_URL" -f supabase/tests/sql/alcada_nao_se_forja.test.sql
-- Postgres descartável com as permissões de produção, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(36);

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa,
       (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, lanca, '_t e708', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx;
INSERT INTO public.configuracoes_aprovacao (empresa_id, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
SELECT empresa, 5000, 1, true FROM _fx;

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
  RESET ROLE;
  RETURN SQLERRM;
END $$;

CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid(), forn uuid DEFAULT gen_random_uuid());
CREATE FUNCTION pg_temp.id(p_nome text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p_nome $$;
-- Conta lançada pela API, com fornecedor e o pedido de aprovação feito por quem lançou.
CREATE FUNCTION pg_temp.conta(p_nome text, p_valor numeric) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  INSERT INTO _c (nome) VALUES (p_nome) RETURNING id INTO v;
  INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT forn, '_t ' || p_nome, lpad((('x' || substr(md5(v::text), 1, 6))::bit(24)::int % 100000000000)::text, 14, '0'), (SELECT empresa FROM _fx) FROM _c WHERE id = v;
  PERFORM pg_temp.api('lanca', format(
    'INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
     VALUES (%L, %L, %s, ''2031-01-10'', ''pendente'', %L, %L, %L, %L)',
    v, '_t ' || p_nome, p_valor, (SELECT empresa FROM _fx), (SELECT forn FROM _c WHERE id = v), (SELECT lanca FROM _fx), p_nome));
  RETURN pg_temp.api('lanca', format('INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por) VALUES (%L, %L, %L)',
    (SELECT lanca FROM _fx), v, (SELECT lanca FROM _fx)));
END $$;
CREATE FUNCTION pg_temp.sol(p_nome text) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.id(p_nome) ORDER BY solicitado_em DESC, created_at DESC, id DESC LIMIT 1 $$;
CREATE FUNCTION pg_temp.aprova(p_quem text, p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.aprovar_solicitacao_pagamento(%L)', pg_temp.sol(p_nome))) $$;
CREATE FUNCTION pg_temp.paga(p_nome text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE id = %L', pg_temp.id(p_nome))) $$;
-- Marca o pedido como rejeitado como a API faz (UPDATE da própria solicitação como quem tem o papel de Financeiro).
CREATE FUNCTION pg_temp.solta(p_nome text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('UPDATE public.solicitacoes_aprovacao SET status = ''rejeitado'', motivo_rejeicao = ''revisar'' WHERE id = %L', pg_temp.sol(p_nome))) $$;
CREATE FUNCTION pg_temp.pede(p_quem text, p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por) VALUES (%L, %L, %L)',
    (SELECT lanca FROM _fx), pg_temp.id(p_nome), (SELECT lanca FROM _fx))) $$;
CREATE FUNCTION pg_temp.assinaturas(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(CASE a.user_id WHEN f.analista THEN 'analista' WHEN f.diretora THEN 'diretora' ELSE 'lanca' END, ', ' ORDER BY 1), 'ninguém')
    FROM public.aprovacao_assinaturas a
    JOIN _fx f ON true
   WHERE a.solicitacao_id = pg_temp.sol(p_nome) $$;
INSERT INTO public.profiles (id, user_id, email, full_name)
SELECT u, u, u::text || '@teste.invalid', nome FROM _fx, LATERAL (VALUES (lanca, 'lanca'), (analista, 'analista'), (diretora, 'diretora')) v(u, nome) ON CONFLICT (id) DO NOTHING;

-- 1. Legítimo: quem lançou pede, a Diretora aprova, outra pessoa paga -------------------------
SELECT is(pg_temp.conta('leg', 9000), 'ok 1', 'conta de R$ 9.000 com pedido de aprovação');
SELECT is(pg_temp.aprova('analista', 'leg'), 'alcada_insuficiente', 'acima de R$ 5.000 o analista não aprova');
SELECT is(pg_temp.aprova('diretora', 'leg'), 'ok 1', 'a Diretora aprova');
SELECT is(pg_temp.paga('leg', 'analista'), 'ok 1', 'outra pessoa do Financeiro paga');
-- Quem pediu não registra a saída: a conta está aprovada, então a recusa que sobra é a do pedido.
SELECT is(pg_temp.conta('prop', 9000), 'ok 1', 'conta de R$ 9.000 pedida por quem lançou');
SELECT is(pg_temp.aprova('diretora', 'prop'), 'ok 1', 'a Diretora aprova a segunda');
SELECT is(pg_temp.paga('prop', 'lanca'), 'Quem pediu o pagamento não pode pagar', 'quem pediu não paga');
SELECT is((SELECT status FROM public.contas_pagar WHERE id = pg_temp.id('prop')), 'pendente', 'e a conta continua em aberto');

-- 2. Assinatura forjada -----------------------------------------------------------------------
SELECT is(pg_temp.conta('forj', 9000), 'ok 1', 'conta de R$ 9.000 com pedido de aprovação');
SELECT is(pg_temp.api('lanca', format('INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id) VALUES (%L, %L)', pg_temp.sol('forj'), (SELECT diretora FROM _fx))),
  'A assinatura sai da tela de aprovações', 'colocar a assinatura da Diretora direto na tabela é recusado');
SELECT is(pg_temp.api('lanca', format('UPDATE public.aprovacao_assinaturas SET user_id = %L WHERE solicitacao_id = %L', (SELECT diretora FROM _fx), pg_temp.sol('forj'))),
  'permission denied for table aprovacao_assinaturas', 'trocar o autor da assinatura é recusado');
SELECT is(pg_temp.api('servico', format('INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id) VALUES (%L, %L)', pg_temp.sol('forj'), (SELECT diretora FROM _fx))),
  'A assinatura sai da tela de aprovações', 'a chave de serviço também não assina por fora');
SELECT is(pg_temp.assinaturas('forj'), 'ninguém', 'e nenhuma assinatura foi gravada');

-- 3. Pedido trocado de autor ------------------------------------------------------------------
SELECT is(pg_temp.api('lanca', format('UPDATE public.solicitacoes_aprovacao SET solicitado_por = %L WHERE id = %L', (SELECT analista FROM _fx), pg_temp.sol('forj'))),
  'Quem pediu, quando pediu e a conta do pedido não mudam', 'passar o pedido para o nome de outra pessoa é recusado');
SELECT is((SELECT solicitado_por FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('forj')), (SELECT lanca FROM _fx), 'o pedido continua em nome de quem pediu');

-- 4. A assinatura registrada não muda depois ---------------------------------------------------
SELECT is(pg_temp.aprova('diretora', 'forj'), 'ok 1', 'a Diretora aprova o pedido da assinatura forjada');
SELECT is(pg_temp.api('lanca', format('UPDATE public.aprovacao_assinaturas SET valor_assinado = 1 WHERE solicitacao_id = %L', pg_temp.sol('forj'))),
  'permission denied for table aprovacao_assinaturas', 'nem o valor visto se reescreve');
SELECT is(pg_temp.api('lanca', format('DELETE FROM public.aprovacao_assinaturas WHERE solicitacao_id = %L', pg_temp.sol('forj'))),
  'permission denied for table aprovacao_assinaturas', 'nem a assinatura da Diretora se apaga');
SELECT is(pg_temp.assinaturas('forj'), 'diretora', 'a assinatura da Diretora continua valendo');

-- 5. Decidir é pela tela: recusa e reabertura não voltam por UPDATE direto ----------------------
SELECT is(pg_temp.api('diretora', format('UPDATE public.solicitacoes_aprovacao SET status = ''rejeitado'', motivo_rejeicao = ''confira'' WHERE id = %L', pg_temp.sol('leg'))),
  'ok 1', 'a Diretora rejeita o pedido pela tela');
SELECT is(pg_temp.assinaturas('leg'), 'diretora', 'recusar apaga a assinatura de quem pediu de novo');
SELECT is(pg_temp.api('analista', format('UPDATE public.solicitacoes_aprovacao SET status = ''pendente'' WHERE id = %L', pg_temp.sol('leg'))),
  'O pagamento é aprovado pela tela de aprovações', 'pedido encerrado não volta a ficar em aberto à mão');
SELECT is(pg_temp.api('analista', format('UPDATE public.solicitacoes_aprovacao SET status = ''aprovado'' WHERE id = %L', pg_temp.sol('leg'))),
  'O pagamento é aprovado pela tela de aprovações', 'nem volta a "aprovado" à mão');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('leg')), 'rejeitado', 'o pedido continua recusado');

-- 6. Ninguém põe o próprio nome como aprovador fora da tela ------------------------------------
SELECT is(pg_temp.api('analista', format('UPDATE public.solicitacoes_aprovacao SET aprovado_por = %L WHERE id = %L', (SELECT analista FROM _fx), pg_temp.sol('forj'))),
  'O pagamento é aprovado pela tela de aprovações', 'ninguém põe o próprio nome como aprovador fora da tela');

-- 7. A trilha é só do banco ---------------------------------------------------------------------
SELECT is(pg_temp.api('analista', 'UPDATE public.auditoria_financeira SET dados_novos = ''{}''::jsonb'), 'permission denied for table auditoria_financeira',
  'a trilha financeira não é reescrita pelo cliente logado');
SELECT is(pg_temp.api('servico', 'INSERT INTO public.auditoria_financeira (tabela, operacao) VALUES (''t'', ''INSERT'')'), 'ok 1',
  'a regravação de produção continua podendo escrever a trilha');

-- 8. Duas assinaturas: a conta só ganha aprovador quando o quórum fecha ---------------------
SELECT is(pg_temp.api('servico', format('UPDATE public.configuracoes_aprovacao SET aprovadores_obrigatorios = 2 WHERE empresa_id = %L', (SELECT empresa FROM _fx))),
  'ok 1', 'a empresa passa a exigir duas assinaturas');
SELECT is(pg_temp.conta('duo', 3000), 'ok 1', 'conta de R$ 3.000 com duas assinaturas exigidas');
SELECT is(pg_temp.aprova('analista', 'duo'), 'ok 1', 'a primeira assinatura é registrada');
SELECT is((SELECT count(*) FROM public.aprovacao_assinaturas WHERE solicitacao_id = pg_temp.sol('duo')), 1::bigint,
  'e é uma assinatura só: o pedido segue pendente');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('duo')), 'pendente',
  'com uma assinatura o pedido não está aprovado');
SELECT is((SELECT aprovado_por FROM public.contas_pagar WHERE id = pg_temp.id('duo')), NULL::uuid,
  'e a conta não recebe aprovador antes da segunda assinatura');
SELECT is(pg_temp.aprova('diretora', 'duo'), 'ok 1', 'a segunda assinatura fecha o quórum');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('duo')), 'aprovado',
  'aí sim o pedido está aprovado');
SELECT is((SELECT aprovado_por FROM public.contas_pagar WHERE id = pg_temp.id('duo')), (SELECT diretora FROM _fx),
  'e a conta passa a ter aprovador: quem fechou o quórum');

SELECT * FROM finish();
ROLLBACK;
