-- ============================================================
-- pgTAP: alçada de pagamento pela porta da API
-- (migration 20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql)
--
-- Cada passo roda como a API roda: papel `authenticated` (ou `service_role`), com a
-- RLS e as permissões valendo. Superusuário só monta e confere o cenário.
--   psql "$DATABASE_URL" -f supabase/tests/sql/alcada_pela_api.test.sql
-- Postgres descartável com as permissões de produção, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(83);
-- Soma só do próprio dia; a janela de sete dias tem teste próprio (soma_por_recebedor).
INSERT INTO public.parametros_pagamento (chave, valor, motivo) VALUES ('soma_dias', 1, '_t');
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa,
       (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, lanca, '_t api', '11444777000161' FROM _fx;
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
  RETURN SQLERRM;
END $$;

CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid(), forn uuid);
-- Conta nova, sempre lançada pela API. p_forn: rótulo do fornecedor (nulo = sem fornecedor).
CREATE TEMP TABLE _f (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid(), cnpj text);
CREATE SEQUENCE pg_temp.seq_cnpj START 10000001;
CREATE FUNCTION pg_temp.forn(p_nome text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid;
BEGIN
  SELECT id INTO v FROM _f WHERE nome = p_nome;
  IF v IS NULL THEN
    INSERT INTO _f (nome, cnpj) VALUES (p_nome, nextval('pg_temp.seq_cnpj')::text || '000199') RETURNING id INTO v;
    INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT f.id, '_t ' || p_nome, f.cnpj, x.empresa FROM _f f, _fx x WHERE f.id = v;
  END IF;
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.conta(p_nome text, p_valor numeric, p_forn text, p_venc date, p_extra text DEFAULT '') RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid; v_f uuid := CASE WHEN p_forn IS NOT NULL THEN pg_temp.forn(p_forn) END;
BEGIN
  INSERT INTO _c (nome, forn) VALUES (p_nome, v_f) RETURNING id INTO v;
  RETURN pg_temp.api('lanca', format(
    'INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento%s)
     SELECT %L, %L, %s, %L, ''pendente'', %L, %L, %L, %L%s',
    CASE WHEN p_extra <> '' THEN ', ' || split_part(p_extra, '|', 1) ELSE '' END,
    v, '_t ' || p_nome, p_valor, p_venc, (SELECT empresa FROM _fx), v_f, (SELECT lanca FROM _fx), p_nome,
    CASE WHEN p_extra <> '' THEN ', ' || split_part(p_extra, '|', 2) ELSE '' END));
END $$;
CREATE FUNCTION pg_temp.id(p_nome text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p_nome $$;
CREATE FUNCTION pg_temp.pede(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('lanca', format('INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por) VALUES (%L, %L, %L)', lanca, pg_temp.id(p_nome), lanca)) FROM _fx $$;
CREATE FUNCTION pg_temp.sol(p_nome text) RETURNS uuid LANGUAGE sql AS $$
  SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.id(p_nome) ORDER BY solicitado_em DESC, created_at DESC, id DESC LIMIT 1 $$;
CREATE FUNCTION pg_temp.aprova(p_quem text, p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.aprovar_solicitacao_pagamento(%L)', pg_temp.sol(p_nome))) $$;
CREATE FUNCTION pg_temp.muda(p_quem text, p_nome text, p_set text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('UPDATE public.contas_pagar SET %s WHERE id = %L', p_set, pg_temp.id(p_nome))) $$;
CREATE FUNCTION pg_temp.paga(p_nome text, p_quem text DEFAULT 'lanca') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.muda(p_quem, p_nome, 'status = ''pago'', valor_pago = valor') $$;
CREATE FUNCTION pg_temp.aprovada(p_nome text, p_valor numeric, p_forn text, p_venc date, p_por text DEFAULT 'analista') RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.conta(p_nome, p_valor, p_forn, p_venc);
  PERFORM pg_temp.pede(p_nome);
  RETURN pg_temp.aprova(p_por, p_nome);
END $$;
-- Pagamento pelo caixa, com o comprovante que a regra pede.
CREATE FUNCTION pg_temp.paga_no_caixa(p_nome text, p_valor numeric, p_dia date) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text := '_t/' || gen_random_uuid() || '.pdf';
BEGIN
  INSERT INTO storage.objects (bucket_id, name) VALUES ('financeiro', v);
  INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, user_id, storage_path, finalidade, nome_arquivo, url, created_at)
  SELECT 'contas_pagar', pg_temp.id(p_nome), empresa, lanca, v, 'comprovante_pagamento', 't.pdf', v, clock_timestamp() FROM _fx;
  RETURN pg_temp.api('lanca', format('SELECT public.registrar_pagamento_titulo(%L, %s, %L, NULL, ''saiu no banco ontem'')', pg_temp.id(p_nome), p_valor, p_dia));
END $$;
INSERT INTO storage.buckets (id, name) VALUES ('financeiro', 'financeiro') ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp.status(p_nome text) RETURNS text LANGUAGE sql AS $$ SELECT status FROM public.contas_pagar WHERE id = pg_temp.id(p_nome) $$;
\set recusa '''Pagamento a fornecedor exige aprovação na alçada'''

-- 1. Cada faixa, do pedido ao pagamento ----------------------------------------------
SELECT is(pg_temp.conta('f1', 4000, 'A', '2031-01-10'), 'ok 1', 'conta lançada pela API');
SELECT is(pg_temp.paga('f1'), :recusa, 'sem aprovação não paga');
SELECT is(pg_temp.pede('f1'), 'ok 1', 'pedido de aprovação criado');
SELECT is(pg_temp.aprova('lanca', 'f1'), 'autoaprovacao_nao_permitida', 'quem lançou não aprova');
SELECT is(pg_temp.aprova('analista', 'f1'), 'ok 1', 'até R$ 5.000 o analista aprova');
SELECT is(pg_temp.paga('f1'), 'ok 1', 'e a conta é paga');
SELECT is(pg_temp.aprovada('f2', 8000, 'B', '2031-01-11'), 'alcada_insuficiente', 'acima de R$ 5.000 o analista não aprova');
SELECT is(pg_temp.aprova('diretora', 'f2'), 'ok 1', 'a diretora aprova');
SELECT is(pg_temp.paga('f2'), 'ok 1', 'e a conta é paga');

-- 2. Fornecedor da conta ---------------------------------------------------------------
SELECT pg_temp.aprovada('troca', 1000, 'C', '2031-01-12');
SELECT is(pg_temp.muda('lanca', 'troca', format('fornecedor_id = %L, status = ''pago'', valor_pago = 1000', pg_temp.forn('C2'))), 'O fornecedor muda antes do pagamento, com nova aprovação',
          'trocar o fornecedor e pagar na mesma gravação é recusado');
SELECT is(pg_temp.muda('servico', 'troca', format('fornecedor_id = %L, status = ''pago'', valor_pago = 1000', pg_temp.forn('C2'))), 'O fornecedor muda antes do pagamento, com nova aprovação',
          'também pela chave de serviço');
SELECT is(pg_temp.muda('lanca', 'troca', format('fornecedor_id = %L', pg_temp.forn('C2'))), 'ok 1', 'corrigir o fornecedor antes de pagar é permitido');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('troca')), 'rejeitado', 'e pede nova aprovação');
SELECT is(pg_temp.paga('troca'), :recusa, 'a aprovação do fornecedor anterior não vale');
SELECT pg_temp.conta('tira', 1000, 'D', '2031-01-13');
SELECT is(pg_temp.muda('lanca', 'tira', 'fornecedor_id = NULL, status = ''pago'', valor_pago = 1000'), 'O fornecedor muda antes do pagamento, com nova aprovação', 'tirar o fornecedor e pagar é recusado');
SELECT is(pg_temp.muda('lanca', 'tira', 'fornecedor_id = NULL'), 'Conta de fornecedor não fica sem fornecedor', 'conta de fornecedor não fica sem fornecedor');
SELECT is(pg_temp.muda('servico', 'tira', 'fornecedor_id = NULL'), 'Conta de fornecedor não fica sem fornecedor', 'nem pela chave de serviço');
SELECT is(pg_temp.paga('tira', 'servico'), :recusa, 'chave de serviço também precisa da aprovação');

-- 3. Soma do dia ---------------------------------------------------------------------------
SELECT pg_temp.aprovada('s1', 3000, 'E', '2031-02-01');
SELECT pg_temp.aprovada('s2', 3000, 'E', '2031-02-02');
SELECT is(pg_temp.paga('s1'), 'ok 1', 'primeira conta do dia, R$ 3.000');
SELECT is(pg_temp.muda('lanca', 's1', 'deleted_at = now()'), 'ok 1', 'conta paga vai para a lixeira');
SELECT is(pg_temp.paga('s2'), :recusa, 'na lixeira, o que foi pago no dia continua somando');

SELECT pg_temp.aprovada('x1', 3000, 'F', '2031-02-03');
SELECT pg_temp.aprovada('x2', 3000, 'F', '2031-02-04');
INSERT INTO public.asaas_transfers (empresa_id, valor, chave_pix, tipo_chave, status, conta_pagar_id, fornecedor_id, idempotency_key, user_id)
SELECT empresa, 3000, 'pix@teste.invalid', 'EMAIL', 'DONE', pg_temp.id('x1'), pg_temp.forn('F'), '_t x1', lanca FROM _fx;
SELECT matches(pg_temp.muda('lanca', 'x1', 'status = ''cancelado'''), 'pago -> cancelado', 'o PIX confirmado paga a conta, que não se cancela mais');
SELECT is(pg_temp.paga('x2'), :recusa, 'o PIX enviado no dia continua somando');

SELECT pg_temp.aprovada('o1', 3000, 'G', '2031-02-05');
SELECT pg_temp.aprovada('o2', 3000, 'G', '2031-02-06');
SELECT pg_temp.aprovada('o3', 3000, 'G', '2031-02-07');
SELECT is(pg_temp.paga_no_caixa('o1', 3000, (SELECT hoje - 1 FROM _fx)), 'ok 1', 'pagamento de ontem registrado hoje');
SELECT is(pg_temp.paga_no_caixa('o2', 3000, (SELECT hoje - 1 FROM _fx)), :recusa, 'segundo de ontem soma com o primeiro, no dia do pagamento');
SELECT is(pg_temp.paga_no_caixa('o3', 3000, (SELECT hoje FROM _fx)), :recusa, 'o de hoje soma com o que foi registrado hoje, mesmo com data de ontem');

SELECT pg_temp.aprovada('l1', 3000, 'H', '2031-02-08');
SELECT pg_temp.aprovada('l2', 3000, 'H', '2031-02-09');
SELECT is((SELECT pg_temp.api('lanca', format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE id IN (%L, %L)', pg_temp.id('l1'), pg_temp.id('l2')))),
          :recusa, 'lote sem data de pagamento também soma');
SELECT is(pg_temp.paga('l1'), 'ok 1', 'uma por vez, a primeira passa');
SELECT is((SELECT data_pagamento FROM public.contas_pagar WHERE id = pg_temp.id('l1')), (SELECT hoje FROM _fx), 'e fica com a data do pagamento');
SELECT is(pg_temp.paga('l2'), :recusa, 'a segunda do dia não');
SELECT pg_temp.aprovada('v1', 100, 'H2', '2031-02-10');
SELECT pg_temp.paga('v1');
SELECT is(pg_temp.muda('lanca', 'v1', 'data_pagamento = data_pagamento - 1'), 'Pagamento feito não se edita na conta', 'a data de um pagamento feito não muda');

-- 4. Conta aprovada que passa do limite por causa de outra ---------------------------------------
SELECT pg_temp.aprovada('p1', 3000, 'I', '2031-03-01');
SELECT is((SELECT (pg_temp.api('lanca', format('SELECT 1 WHERE (public.situacao_aprovacao_conta(%L) ->> ''liberada'')::boolean', pg_temp.id('p1'))))), 'ok 1', 'aprovada: a tela libera o pagamento');
SELECT pg_temp.conta('p2', 3000, 'I', '2031-03-01');
SELECT is(pg_temp.paga('p1'), :recusa, 'chegou outra conta no mesmo dia: passa do limite do analista');
SELECT is((SELECT (pg_temp.api('lanca', format('SELECT 1 WHERE NOT (public.situacao_aprovacao_conta(%L) ->> ''liberada'')::boolean', pg_temp.id('p1'))))), 'ok 1', 'a tela sabe que a aprovação não basta mais');
SELECT is(pg_temp.pede('p1'), 'ok 1', 'novo pedido de aprovação');
SELECT is(pg_temp.aprova('analista', 'p1'), 'alcada_insuficiente', 'agora é acima do analista');
SELECT is(pg_temp.aprova('diretora', 'p1'), 'ok 1', 'a diretora assina');
SELECT is(pg_temp.paga('p1'), 'ok 1', 'e a conta é paga');

-- 5. Quem lançou e quem pediu ficam registrados ------------------------------------------------------
SELECT pg_temp.conta('q1', 900, 'J', '2031-04-01');
SELECT pg_temp.pede('q1');
SELECT is(pg_temp.muda('lanca', 'q1', format('user_id = %L', (SELECT diretora FROM _fx))), 'Quem lançou a conta não muda', 'quem lançou a conta não muda');
SELECT is(pg_temp.api('lanca', format('UPDATE public.solicitacoes_aprovacao SET user_id = %L WHERE id = %L', (SELECT diretora FROM _fx), pg_temp.sol('q1'))), 'Quem pediu, quando pediu e a conta do pedido não mudam', 'quem pediu não muda');
SELECT is(pg_temp.api('lanca', format('UPDATE public.solicitacoes_aprovacao SET solicitado_por = %L WHERE id = %L', (SELECT diretora FROM _fx), pg_temp.sol('q1'))), 'Quem pediu, quando pediu e a conta do pedido não mudam', 'nem em solicitado_por');
SELECT pg_temp.api('lanca', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento) VALUES (%L, ''_t outro'', 10, ''2031-04-02'', ''pendente'', %L, %L, %L, ''outro'')',
  gen_random_uuid(), (SELECT empresa FROM _fx), pg_temp.forn('J'), (SELECT diretora FROM _fx)));
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.descricao = '_t outro' AND c.user_id IS DISTINCT FROM lanca), 0, 'conta criada em nome de outra pessoa não existe');

-- 6. Só se paga até o valor aprovado e o saldo ---------------------------------------------------------
SELECT pg_temp.aprovada('m1', 100, 'K', '2031-05-01');
SELECT is(pg_temp.muda('lanca', 'm1', 'status = ''pago'', valor_pago = 50000'), 'Pagamento maior que o saldo da conta', 'aprovada em R$ 100 não aceita R$ 50.000');
SELECT is(pg_temp.paga_no_caixa('m1', 50000, (SELECT hoje FROM _fx)), 'Pagamento maior que o saldo da conta', 'nem pelo caixa');
SELECT is(pg_temp.paga('m1'), 'ok 1', 'aceita os R$ 100');
SELECT pg_temp.conta('m2', 100, NULL, '2031-05-02');
SELECT is(pg_temp.muda('lanca', 'm2', 'status = ''pago'', valor_pago = 50000'), 'Pagamento maior que o saldo da conta', 'conta sem fornecedor também respeita o saldo');
SELECT pg_temp.pede('m2');
SELECT pg_temp.aprova('analista', 'm2');
SELECT is(pg_temp.paga('m2'), 'ok 1', 'e abaixo do limite basta o analista');
SELECT is(pg_temp.muda('lanca', 'm2', 'valor = 9000'), 'Conta paga não aumenta de valor', 'conta paga não aumenta de valor');

-- 7. Conta não nasce paga ----------------------------------------------------------------------------------
SELECT is(pg_temp.api('lanca', format('INSERT INTO public.contas_pagar (descricao, valor, valor_pago, data_vencimento, status, empresa_id, numero_documento) VALUES (''_t nasce'', 20000, 20000, ''2031-06-01'', ''pago'', %L, ''nasce'')', (SELECT empresa FROM _fx))), 'Conta a pagar nasce em aberto',
          'conta sem fornecedor não nasce paga');
SELECT is(pg_temp.api('servico', format('INSERT INTO public.contas_pagar (descricao, valor, valor_pago, data_vencimento, status, empresa_id, fornecedor_id, numero_documento) VALUES (''_t nasce2'', 20, 20, ''2031-06-02'', ''pago'', %L, %L, ''nasce2'')', (SELECT empresa FROM _fx), pg_temp.forn('L'))), 'Conta a pagar nasce em aberto',
          'nem pela chave de serviço');
SELECT is(pg_temp.muda('lanca', 'm2', format('fornecedor_id = %L', pg_temp.forn('L'))), 'O fornecedor de conta com pagamento não muda', 'conta já paga não recebe fornecedor depois');
SELECT is(pg_temp.api('lanca', format('DELETE FROM public.contas_pagar WHERE id = %L', pg_temp.id('m2'))), 'Conta com pagamento não é excluída', 'conta com pagamento não é excluída');

-- 8. Baixa do servidor depois do PIX ---------------------------------------------------------------------------
SELECT pg_temp.conta('b1', 700, 'M', '2031-07-01');
INSERT INTO public.asaas_transfers (empresa_id, valor, chave_pix, tipo_chave, status, conta_pagar_id, fornecedor_id, idempotency_key, user_id)
SELECT empresa, 1, 'pix@teste.invalid', 'EMAIL', 'DONE', pg_temp.id('b1'), pg_temp.forn('M'), '_t b1', lanca FROM _fx;
SELECT is(pg_temp.paga('b1', 'servico'), 'Pagamento a fornecedor exige aprovação na alçada', 'PIX de R$ 1 não dá baixa em R$ 700');
UPDATE public.asaas_transfers SET valor = 700 WHERE idempotency_key = '_t b1';
SELECT is(pg_temp.paga('b1', 'servico'), 'ok 1', 'PIX liberado do valor inteiro dá baixa');

-- 9. O que prova o pagamento não se edita ---------------------------------------------------------------------------
SELECT pg_temp.aprovada('z1', 3000, 'N', '2031-08-01');
SELECT pg_temp.aprovada('z2', 3000, 'N', '2031-08-02');
SELECT is(pg_temp.paga_no_caixa('z1', 3000, (SELECT hoje + 1 FROM _fx)), 'A data do pagamento não pode ser futura', 'pagamento não tem data futura');
SELECT is(pg_temp.paga_no_caixa('z1', 2999, (SELECT hoje FROM _fx)), 'ok 1', 'pagamento parcial de hoje pelo caixa');
CREATE FUNCTION pg_temp.caixa(p_nome text, p_acao text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api('lanca', format(p_acao || ' WHERE conta_pagar_id = %L', pg_temp.id(p_nome))) $$;
SELECT is(pg_temp.caixa('z1', 'UPDATE public.movimentacoes SET data_movimentacao = data_movimentacao - interval ''1 day'''), 'Lançamento de pagamento não se altera', 'a data do lançamento não muda');
SELECT is(pg_temp.caixa('z1', 'UPDATE public.movimentacoes SET valor = 1'), 'Lançamento de pagamento não se altera', 'nem o valor');
SELECT is(pg_temp.caixa('z1', 'DELETE FROM public.movimentacoes'), 'Lançamento de pagamento não se altera', 'nem é apagado');
SELECT is(pg_temp.muda('lanca', 'z1', 'status = ''pendente'', valor_pago = 0'), 'Pagamento feito não se edita na conta', 'o pagamento não se desfaz direto na conta');
SELECT is(pg_temp.caixa('z1', 'UPDATE public.movimentacoes SET deleted_at = now()'), 'ok 1', 'o estorno do lançamento é permitido');
SELECT is(pg_temp.status('z1'), 'pendente', 'e a conta volta a ficar em aberto');
SELECT is(pg_temp.paga('z2'), :recusa, 'mas o que saiu no dia continua somando');
SELECT matches(pg_temp.api('lanca', format('UPDATE public.asaas_transfers SET status = ''CANCELLED'' WHERE conta_pagar_id = %L', pg_temp.id('x1'))),
          'permission denied|só é gravada pelo servidor', 'PIX enviado não muda pela tela');
SELECT is(pg_temp.api('servico', format('UPDATE public.asaas_transfers SET status = ''DONE'' WHERE conta_pagar_id = %L', pg_temp.id('x1'))), 'ok 1', 'o servidor atualiza o PIX');
SELECT pg_temp.aprovada('w1', 100, 'O', '2031-08-03');
SELECT is(pg_temp.muda('lanca', 'w1', 'valor = 4000'), 'ok 1', 'valor corrigido depois da aprovação');
SELECT is((SELECT status FROM public.solicitacoes_aprovacao WHERE id = pg_temp.sol('w1')), 'rejeitado', 'pede nova aprovação');
SELECT is(pg_temp.paga('w1'), :recusa, 'a aprovação de R$ 100 não paga R$ 4.000');
SELECT is(pg_temp.api('lanca', format('INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, descricao, conta_pagar_id, origem) SELECT %L, ''saida'', 4000, current_date, ''_t'', %L, ''conciliacao''', (SELECT empresa FROM _fx), pg_temp.id('w1'))),
          'Pagamento manual só fecha com comprovante: anexe o comprovante deste pagamento (PDF ou imagem) à conta e registre de novo', 'saída ligada à conta pela API é pagamento manual');

-- 9b. Conciliação com o extrato: vale o que saiu do banco -----------------------------------------------------------
CREATE TEMP TABLE _b AS SELECT gen_random_uuid() AS banco;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, agencia, conta) SELECT b.banco, empresa, '_t', '000', '1', '1' FROM _b b, _fx;
CREATE FUNCTION pg_temp.concilia(p_nome text, p_saiu numeric, p_ajuste numeric) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.transacoes_bancarias (id, conta_bancaria_id, data, descricao, valor, tipo, saldo)
  SELECT v, banco, hoje, '_t', p_saiu, 'despesa', 0 FROM _b, _fx;
  RETURN pg_temp.api('servico', format('SELECT public.confirmar_conciliacao_manual(%L::uuid, %L::uuid, %L::uuid, NULL::uuid, %s::numeric)',
    v, (SELECT lanca FROM _fx), pg_temp.id(p_nome), p_ajuste));
END $$;
SELECT pg_temp.aprovada('e1', 100, 'P', '2031-10-01');
SELECT is(pg_temp.concilia('e1', 105, 5), :recusa, 'R$ 105 no extrato não cabem na aprovação de R$ 100');
SELECT is(pg_temp.muda('lanca', 'e1', 'valor = 105'), 'ok 1', 'os juros entram no valor da conta');
SELECT pg_temp.pede('e1');
SELECT is(pg_temp.aprova('analista', 'e1'), 'ok 1', 'com nova aprovação');
SELECT is(pg_temp.concilia('e1', 105, 0), 'ok 1', 'e a conciliação fecha a conta');
SELECT is(pg_temp.status('e1'), 'pago', 'conta conciliada fica paga');
SELECT pg_temp.aprovada('e2', 100, 'Q', '2031-10-02');
SELECT is(pg_temp.concilia('e2', 95, 5), 'ok 1', 'desconto do fornecedor cabe na mesma aprovação');
SELECT pg_temp.conta('e3', 100, NULL, '2031-10-03');
SELECT is(pg_temp.concilia('e3', 105, 5), :recusa, 'conta sem fornecedor cadastrado segue a mesma regra na conciliação');

-- 10. Quem recebe o papel enxerga as contas de todas as empresas do administrador ------------------------------------
CREATE TEMP TABLE _g AS SELECT gen_random_uuid() AS adm, gen_random_uuid() AS nova, gen_random_uuid() AS prova,
  gen_random_uuid() AS emp2, gen_random_uuid() AS alheia, gen_random_uuid() AS forn2, gen_random_uuid() AS conta2;
INSERT INTO auth.users (id, email) SELECT adm, adm || '@exemplo.com' FROM _g UNION ALL SELECT nova, nova || '@exemplo.com' FROM _g
UNION ALL SELECT prova, prova || '@teste.invalid' FROM _g;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT emp2, adm, '_t api 2', '11222333000181' FROM _g
UNION ALL SELECT alheia, lanca, '_t alheia', '99888777000166' FROM _g, _fx;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT adm, 'admin'::public.app_role, true FROM _g
UNION ALL SELECT nova, 'financeiro', true FROM _g UNION ALL SELECT prova, 'financeiro', true FROM _g ON CONFLICT DO NOTHING;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT adm, e, 'admin'::public.app_role, true FROM _g, _fx, LATERAL (VALUES (empresa), (emp2)) v(e)
ON CONFLICT (user_id, empresa_id) DO UPDATE SET role = 'admin', ativo = true;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT forn2, '_t F emp2', '20000001000199', emp2 FROM _g;
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
SELECT conta2, '_t emp2', 9000, '2031-09-01', 'pendente', emp2, forn2, adm, 'emp2' FROM _g;
ALTER TABLE _fx ADD COLUMN adm uuid, ADD COLUMN nova uuid;
UPDATE _fx SET adm = _g.adm, nova = _g.nova FROM _g;
SELECT is(pg_temp.api('nova', format('SELECT 1 FROM public.contas_pagar WHERE id = %L', (SELECT conta2 FROM _g))), 'ok 0', 'sem papel não vê a conta da outra empresa');
SELECT is(pg_temp.api('adm', format('INSERT INTO public.papeis_alcada_pagamento (user_id, papel) VALUES (%L, ''diretora_financeira''), (%L, ''analista_financeiro'')', nova, prova)), 'ok 2', 'administrador dá o papel') FROM _g;
SELECT is(pg_temp.api('nova', format('SELECT 1 FROM public.contas_pagar WHERE id = %L', (SELECT conta2 FROM _g))), 'ok 1', 'com o papel passa a ver');
SELECT is(pg_temp.api('adm', format('INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por) VALUES (%L, %L, %L)', adm, conta2, adm)), 'ok 1', 'pedido de aprovação na outra empresa') FROM _g;
SELECT is(pg_temp.api('nova', format('SELECT public.aprovar_solicitacao_pagamento(%L)', (SELECT s.id FROM public.solicitacoes_aprovacao s, _g WHERE s.conta_pagar_id = conta2))), 'ok 1', 'e a nova diretora aprova');
SELECT is((SELECT count(*)::int FROM public.user_empresas ue, _g WHERE ue.user_id = nova AND ue.empresa_id = alheia), 0, 'não entra em empresa que o administrador não administra');
SELECT is((SELECT count(*)::int FROM public.user_empresas ue, _g WHERE ue.user_id = prova AND ue.empresa_id = emp2), 0, 'usuário de teste não ganha empresa');

SELECT * FROM finish();
ROLLBACK;
