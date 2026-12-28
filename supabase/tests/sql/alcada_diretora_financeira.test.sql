-- ============================================================
-- pgTAP: alçada de pagamento por papel, com soma do dia e valor assinado
-- (migration 20261228160400_alcada_diretora_financeira_e_soma_do_dia.sql)
--   psql "$DATABASE_URL" -f supabase/tests/sql/alcada_diretora_financeira.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(34);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa, gen_random_uuid() AS empresa2,
       gen_random_uuid() AS f1, gen_random_uuid() AS f2, gen_random_uuid() AS f2b,
       gen_random_uuid() AS f3, gen_random_uuid() AS f4, gen_random_uuid() AS f5, gen_random_uuid() AS f6,
       gen_random_uuid() AS oc, gen_random_uuid() AS ev;

-- Cada passo roda com o papel que a API usa, com a RLS e as permissões valendo:
-- como(pessoa) = `authenticated`; como_servico() = `service_role`. dono() volta ao
-- superusuário, só para montar e conferir o cenário.
CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.como_servico() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', 'service_role', true),
         set_config('request.jwt.claims', '{"role":"service_role"}', true),
         set_config('role', 'service_role', true);
$$;
CREATE FUNCTION pg_temp.dono() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
$$;
GRANT SELECT ON _fx TO PUBLIC;

INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, lanca, '_t alcada', '11111111000191' FROM _fx
UNION ALL SELECT empresa2, lanca, '_t alcada 2', '22222222000191' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, e, 'financeiro', true
  FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u), LATERAL (VALUES (empresa), (empresa2)) w(e)
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);

INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT f1, '_t F1', '33.000.167/0001-01', empresa FROM _fx
UNION ALL SELECT f2, '_t F2', '60.746.948/0001-12', empresa FROM _fx
UNION ALL SELECT f2b, '_t F2 na outra empresa', '60746948000112', empresa2 FROM _fx
UNION ALL SELECT f3, '_t F3', '47.960.950/0001-21', empresa FROM _fx
UNION ALL SELECT f4, '_t F4', '02.558.157/0001-62', empresa FROM _fx
UNION ALL SELECT f5, '_t F5', '61.186.888/0001-93', empresa FROM _fx
UNION ALL SELECT f6, '_t F6', '33.041.260/0652-90', empresa FROM _fx;

CREATE FUNCTION pg_temp.conta(p_nome text, p_valor numeric, p_forn uuid, p_venc date, p_emp uuid DEFAULT NULL, p_quem uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); v_quem uuid := COALESCE(p_quem, (SELECT lanca FROM _fx));
BEGIN
  PERFORM pg_temp.como(v_quem);
  INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
  SELECT v, '_t ' || p_nome, p_valor, p_venc, 'pendente', COALESCE(p_emp, empresa), p_forn, v_quem, p_nome FROM _fx;
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.pede(p_conta uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid();
BEGIN
  PERFORM pg_temp.como((SELECT lanca FROM _fx));
  INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
  SELECT v, lanca, p_conta, lanca FROM _fx;
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.aprova(p_quem uuid, p_sol uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  PERFORM pg_temp.como(p_quem);
  v := public.aprovar_solicitacao_pagamento(p_sol) ->> 'status';
  PERFORM pg_temp.dono();
  RETURN v;
EXCEPTION WHEN insufficient_privilege THEN
  RETURN SQLERRM;
END $$;
CREATE FUNCTION pg_temp.paga(p_conta uuid) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.como((SELECT lanca FROM _fx));
  UPDATE public.contas_pagar SET valor_pago = valor, status = 'pago' WHERE id = p_conta;
  PERFORM pg_temp.dono();
  RETURN (SELECT status FROM public.contas_pagar WHERE id = p_conta);
EXCEPTION WHEN insufficient_privilege THEN
  RETURN SQLERRM;
END $$;
CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid, sol uuid);
GRANT SELECT ON _c TO PUBLIC;

-- 1. Papéis -------------------------------------------------------------------
SELECT throws_ok(
  $$INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT diretora, 'coordenador_financeiro' FROM _fx$$,
  '23514', NULL, 'o cargo coordenador_financeiro não existe mais');
SELECT lives_ok(
  $$INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
    SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx$$,
  'analista e diretora entram na alçada');
SELECT ok(private.aprovador_na_alcada((SELECT analista FROM _fx), 5000)
          AND NOT private.aprovador_na_alcada((SELECT analista FROM _fx), 5000.01)
          AND private.aprovador_na_alcada((SELECT diretora FROM _fx), 1000000),
          'analista até R$ 5.000,00; diretora sem teto');

-- 2. Uma aprovação por faixa ----------------------------------------------------
INSERT INTO _c SELECT 'baixa', pg_temp.conta('baixa', 4000, f1, DATE '2031-01-10') FROM _fx;
INSERT INTO _c SELECT 'alta', pg_temp.conta('alta', 8000, f1, DATE '2031-02-10') FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id);

SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'baixa')),
          'Pagamento a fornecedor exige aprovação na alçada', 'R$ 4.000 sem aprovação não é pago');
SELECT is(pg_temp.aprova((SELECT lanca FROM _fx), (SELECT sol FROM _c WHERE nome = 'baixa')),
          'autoaprovacao_nao_permitida', 'quem pediu não aprova');
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'baixa')),
          'aprovado', 'faixa até R$ 5.000: analista aprova');
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'baixa')), 'pago', 'e o pagamento passa');
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'alta')),
          'alcada_insuficiente', 'faixa acima de R$ 5.000: analista não aprova');
SELECT is(pg_temp.aprova((SELECT diretora FROM _fx), (SELECT sol FROM _c WHERE nome = 'alta')),
          'aprovado', 'faixa acima de R$ 5.000: diretora aprova');
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'alta')), 'pago', 'e o pagamento passa');

-- 3. Quem lançou não aprova, mesmo se outra pessoa pediu --------------------------
INSERT INTO _c SELECT 'lancada', pg_temp.conta('lancada', 100, f1, DATE '2031-03-10', NULL, diretora) FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'lancada';
SELECT is(pg_temp.aprova((SELECT diretora FROM _fx), (SELECT sol FROM _c WHERE nome = 'lancada')),
          'autoaprovacao_nao_permitida', 'quem lançou a conta não aprova');

-- 4. Soma do dia do fornecedor --------------------------------------------------
INSERT INTO _c SELECT 'dia1', pg_temp.conta('dia1', 3000, f2, DATE '2031-04-10') FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'dia1';
SELECT is(private.valor_para_alcada((SELECT id FROM _c WHERE nome = 'dia1'), 3000), 3000::numeric,
          'uma conta só: vale o próprio valor');
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'dia1')),
          'aprovado', 'R$ 3.000 sozinho: analista aprova');
INSERT INTO _c SELECT 'dia2', pg_temp.conta('dia2', 2500, f2b, DATE '2031-04-10', empresa2) FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'dia2';
SELECT is(private.valor_para_alcada((SELECT id FROM _c WHERE nome = 'dia2'), 2500), 5500::numeric,
          'mesmo CNPJ no mesmo dia soma, também entre empresas');
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'dia2')),
          'alcada_insuficiente', 'dividir em duas contas no dia não escapa da faixa');
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'dia1')),
          'Pagamento a fornecedor exige aprovação na alçada', 'a primeira também sobe para a diretora quando a soma passa');
SELECT is(pg_temp.aprova((SELECT diretora FROM _fx), (SELECT sol FROM _c WHERE nome = 'dia2')), 'aprovado',
          'a diretora aprova a soma');
SELECT pg_temp.como(lanca) FROM _fx;
UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = (SELECT id FROM _c WHERE nome = 'dia2');
SELECT pg_temp.dono();
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'dia1')), 'pago', 'conta cancelada sai da soma');

-- 5. Total da ordem de compra ------------------------------------------------------
INSERT INTO _c SELECT 'oc1', pg_temp.conta('oc1', 4000, f3, DATE '2031-05-10') FROM _fx;
INSERT INTO _c SELECT 'oc2', pg_temp.conta('oc2', 4000, f3, DATE '2031-06-10') FROM _fx;
INSERT INTO public.evento_inbox (evento_id, tipo, origem, processado_em) SELECT ev, 'teste.nada', 'supply', now() FROM _fx;
INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, gatilho, liberacao_status,
   liberada_em, valor_solicitado, conta_pagar_id, empresa_id, fornecedor_id)
SELECT ev, 'supply', oc, right(c.nome, 1)::int, 2, oc || ':' || right(c.nome, 1), 'entrada', 'liberada', now(), 4000, c.id, empresa, f3
  FROM _fx, _c c WHERE c.nome LIKE 'oc_';
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'oc1';
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'oc1')),
          'alcada_insuficiente', 'parcela de R$ 4.000 de uma ordem de R$ 8.000: só a diretora');

-- 6. Valor ou fornecedor mudou depois da aprovação ------------------------------------
INSERT INTO _c SELECT 'muda', pg_temp.conta('muda', 3000, f4, DATE '2031-07-10') FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'muda';
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'muda')), 'aprovado', 'aprovada em R$ 3.000');
SELECT is((SELECT valor_assinado FROM public.aprovacao_assinaturas WHERE solicitacao_id = (SELECT sol FROM _c WHERE nome = 'muda')),
          3000::numeric, 'a assinatura guarda o valor visto');
SELECT pg_temp.como(lanca) FROM _fx;
SELECT throws_ok(
  $$UPDATE public.contas_pagar SET valor = 4900, valor_pago = 4900, status = 'pago' WHERE id = (SELECT id FROM _c WHERE nome = 'muda')$$,
  '42501', 'Pagamento a fornecedor exige aprovação na alçada', 'aumentar e pagar na mesma gravação é recusado');
UPDATE public.contas_pagar SET valor = 4900 WHERE id = (SELECT id FROM _c WHERE nome = 'muda');
SELECT pg_temp.dono();
SELECT ok((SELECT status = 'rejeitado' AND motivo_rejeicao LIKE '%peça nova aprovação%' AND aprovado_por IS NULL
             FROM public.solicitacoes_aprovacao WHERE id = (SELECT sol FROM _c WHERE nome = 'muda')),
          'aumentou o valor: a aprovação cai com o motivo');
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'muda')),
          'Pagamento a fornecedor exige aprovação na alçada', 'e não paga com a aprovação antiga');
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'muda';
SELECT is(pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'muda')), 'aprovado', 'aprovada de novo');
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'muda')), 'pago', 'paga com a aprovação nova');

INSERT INTO _c SELECT 'troca', pg_temp.conta('troca', 1000, f4, DATE '2031-08-10') FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'troca';
SELECT pg_temp.aprova((SELECT analista FROM _fx), (SELECT sol FROM _c WHERE nome = 'troca'));
SELECT pg_temp.como(lanca) FROM _fx;
UPDATE public.contas_pagar SET fornecedor_id = (SELECT f5 FROM _fx) WHERE id = (SELECT id FROM _c WHERE nome = 'troca');
SELECT pg_temp.dono();
SELECT is(pg_temp.paga((SELECT id FROM _c WHERE nome = 'troca')),
          'Pagamento a fornecedor exige aprovação na alçada', 'trocou o fornecedor: exige nova aprovação');

-- 7. Assinatura não aceita valor vindo de fora ------------------------------------------
INSERT INTO _c SELECT 'forja', pg_temp.conta('forja', 50, f5, DATE '2031-09-10') FROM _fx;
UPDATE _c SET sol = pg_temp.pede(id) WHERE nome = 'forja';
SELECT pg_temp.como(analista) FROM _fx;
INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id, valor_assinado)
SELECT c.sol, f.analista, 999999 FROM _c c, _fx f WHERE c.nome = 'forja';
SELECT pg_temp.dono();
SELECT is((SELECT valor_assinado FROM public.aprovacao_assinaturas WHERE solicitacao_id = (SELECT sol FROM _c WHERE nome = 'forja')),
          50::numeric, 'valor assinado é sempre o do banco');

-- 8. Serviço e conta que nasce paga ---------------------------------------------------------
INSERT INTO _c SELECT 'servico', pg_temp.conta('servico', 700, f6, DATE '2031-10-10') FROM _fx;
SELECT pg_temp.como_servico();
SELECT throws_ok(
  $$UPDATE public.contas_pagar SET valor_pago = 700, status = 'pago' WHERE id = (SELECT id FROM _c WHERE nome = 'servico')$$,
  '42501', 'Pagamento a fornecedor exige aprovação na alçada', 'chamada de serviço sem aprovação é recusada');
SELECT throws_ok(
  $$INSERT INTO public.contas_pagar (descricao, valor, valor_pago, data_vencimento, status, empresa_id, fornecedor_id, numero_documento)
    SELECT '_t nasce paga', 900, 900, DATE '2031-11-10', 'pago', empresa, f6, 'nasce' FROM _fx$$,
  '42501', 'Conta a pagar nasce em aberto', 'conta de fornecedor não nasce paga');
SELECT lives_ok(
  $$INSERT INTO public.contas_pagar (descricao, valor, valor_pago, data_vencimento, status, empresa_id, fornecedor_id, numero_documento)
    SELECT '_t quitada por crédito', 0, 0, DATE '2031-11-11', 'pago', empresa, f6, 'credito' FROM _fx$$,
  'parcela quitada só com crédito continua nascendo paga');
INSERT INTO public.asaas_transfers (empresa_id, valor, chave_pix, tipo_chave, status, conta_pagar_id, fornecedor_id, idempotency_key, user_id)
SELECT empresa, 700, 'pix@teste.invalid', 'EMAIL', 'DONE', c.id, f6, '_t servico', lanca FROM _fx, _c c WHERE c.nome = 'servico';
SELECT lives_ok(
  $$UPDATE public.contas_pagar SET valor_pago = 700, status = 'pago' WHERE id = (SELECT id FROM _c WHERE nome = 'servico')$$,
  'baixa do servidor passa quando o PIX já foi liberado pela alçada');

SELECT pg_temp.dono();
SELECT ok(has_function_privilege('authenticated', 'private.valor_para_alcada(uuid, numeric, date)', 'EXECUTE'),
          'quem aprova consegue calcular a soma do dia');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY[
            'private.contas_pagar_reabre_alcada()', 'private.contas_pagar_registro_da_alcada()',
            'private.solicitacao_registro_da_alcada()', 'private.pagamento_na_alcada(uuid, numeric, date)',
            'private.trava_fornecedor(uuid)', 'private.sessao_da_api()']) f,
          unnest(ARRAY['anon', 'authenticated']) r
          WHERE has_function_privilege(r, f, 'EXECUTE')), 0, 'as demais funções da alçada ficam fora do alcance da API');

SELECT * FROM finish();
ROLLBACK;
