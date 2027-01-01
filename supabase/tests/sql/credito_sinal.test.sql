-- pgTAP: sinal de pedido cancelado DEPOIS da compra vira crédito do cliente (E725).
-- Postgres descartável, dentro de BEGIN/ROLLBACK:
--   psql "$DATABASE_URL" -f supabase/tests/sql/credito_sinal.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
GRANT USAGE ON SCHEMA public TO authenticated;
SELECT plan(34);

CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS fin, gen_random_uuid() AS leitor, gen_random_uuid() AS estranho,
  gen_random_uuid() AS empresa, gen_random_uuid() AS outra,
  gen_random_uuid() AS sinal_comprado, gen_random_uuid() AS sinal_antes_da_compra,
  gen_random_uuid() AS sem_sinal, gen_random_uuid() AS sinal_300, gen_random_uuid() AS sinal_outro_cliente,
  gen_random_uuid() AS sinal_500, gen_random_uuid() AS sinal_200;
GRANT SELECT ON _fx TO authenticated;
CREATE TEMP TABLE _r (n text PRIMARY KEY, j jsonb);
GRANT ALL ON _r TO authenticated;

-- Cada passo roda com o papel que a API usa, com RLS e permissões valendo.
CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.dono() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
$$;

INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (fin), (leitor), (estranho)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, fin, '_t Promo', '12345678000199' FROM _fx
UNION ALL SELECT outra, estranho, '_t Outra', '98765432000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT fin, empresa, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT leitor, empresa, 'visualizador'::public.app_role, true FROM _fx
UNION ALL SELECT estranho, outra, 'financeiro'::public.app_role, true FROM _fx;
INSERT INTO public.user_roles (user_id, role) VALUES ((SELECT fin FROM _fx), 'financeiro')
ON CONFLICT DO NOTHING;
UPDATE public.user_empresas SET ativo = false
 WHERE user_id = (SELECT estranho FROM _fx) AND empresa_id = (SELECT empresa FROM _fx);

-- Pedidos: um comprado (o cancelamento gera crédito) e os demais.
INSERT INTO public.contas_receber
  (id, descricao, valor, valor_recebido, data_vencimento, status, empresa_id, cliente_nome, pedido_numero, user_id)
SELECT c, '_t', v, r, DATE '2031-01-10', s, empresa, '_t Cliente', p, fin
FROM _fx, LATERAL (VALUES
  (sinal_comprado, 300, 300, 'cancelado', 'PED-COMPRADO'),
  (sinal_antes_da_compra, 300, 300, 'cancelado', 'PED-NAO-COMPRADO'),
  (sem_sinal, 900, NULL, 'pendente', 'PED-SEM-SINAL'),
  (sinal_300, 300, 300, 'cancelado', 'PED-300'),
  (sinal_outro_cliente, 150, 150, 'cancelado', 'PED-OUTRO'),
  (sinal_500, 500, 500, 'cancelado', 'PED-500'),
  (sinal_200, 200, 200, 'cancelado', 'PED-200B')) v(c, v, r, s, p);
UPDATE public.contas_receber SET cliente_id = NULL WHERE pedido_numero IN ('PED-300', 'PED-OUTRO', 'PED-500', 'PED-200B');

-- Pedidos seguintes da mesma empresa e do mesmo cliente (cliente_id nulo: vale o nome).
INSERT INTO public.contas_receber
  (id, descricao, valor, data_vencimento, status, empresa_id, cliente_nome, pedido_numero, user_id)
SELECT gen_random_uuid(), '_t pedido novo', v, DATE '2031-02-10', 'pendente', empresa, '_t Cliente', p, fin
FROM _fx, LATERAL (VALUES
  (1000, 'PED-NOVO-1000'), (200, 'PED-200'), (150, 'PED-IGUAL-150'), (600, 'PED-DOIS-600'),
  (500, 'PED-SOMA-500')) v(v, p);
-- Pedido de outro cliente (mesma empresa): o crédito do _t Cliente não entra aqui.
INSERT INTO public.contas_receber
  (id, descricao, valor, data_vencimento, status, empresa_id, cliente_nome, pedido_numero, user_id)
SELECT gen_random_uuid(), '_t pedido de outro cliente', 1000, DATE '2031-02-10', 'pendente', empresa, '_t Outro Cliente', 'PED-OUTRO-CLIENTE', fin FROM _fx;

-- O Supply avisou que comprou o material dos pedidos comprados.
INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados) VALUES
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-COMPRADO"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-300"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-SEM-SINAL"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-OUTRO"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-500"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-200B"}'::jsonb);

-- Sem permissão: recusa, nada gravado.
SELECT pg_temp.como((SELECT leitor FROM _fx));
SELECT throws_ok($$ SELECT public.abrir_credito_de_sinal_cancelado((SELECT sinal_comprado FROM _fx), 'x') $$,
  '42501', 'sem_permissao', 'quem só lê não abre crédito');

SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ SELECT public.abrir_credito_de_sinal_cancelado((SELECT sinal_comprado FROM _fx), ' ') $$,
  '23514', 'motivo_obrigatorio', 'motivo é obrigatório');
SELECT throws_ok($$ SELECT public.abrir_credito_de_sinal_cancelado((SELECT sinal_antes_da_compra FROM _fx), 'x') $$,
  '23514', 'cancelamento_antes_da_compra', 'antes da compra o sinal é devolvido, não vira crédito');

-- Normal: gera
INSERT INTO _r SELECT 'c1', public.abrir_credito_de_sinal_cancelado((SELECT sinal_comprado FROM _fx), 'cliente desistiu');
SELECT is((SELECT (j->>'valor')::numeric FROM _r WHERE n = 'c1'), 300.00, 'crédito de R$ 300,00 no valor do sinal pago');
SELECT is((SELECT count(*)::int FROM public.creditos_sinal), 1, 'um único crédito gravado');
SELECT is((SELECT cliente_nome || '|' || pedido_numero FROM public.creditos_sinal), '_t Cliente|PED-COMPRADO',
  'ligado ao cliente e ao pedido de origem');

-- Repetido: abre de novo, continua um crédito só
SELECT is((public.abrir_credito_de_sinal_cancelado((SELECT sinal_comprado FROM _fx), 'de novo')->>'repetido')::boolean,
  true, 'abrir de novo devolve o mesmo crédito');
SELECT is((SELECT count(*)::int FROM public.creditos_sinal), 1, 'cancelar duas vezes não gera dois créditos');

-- Título que não está cancelado não vira crédito (nem pendente, nem pago).
SELECT throws_ok($$ SELECT public.abrir_credito_de_sinal_cancelado((SELECT sem_sinal FROM _fx), 'x') $$,
  '23514', 'titulo_nao_cancelado', 'título pendente não gera crédito');
SELECT is((SELECT count(*)::int FROM public.creditos_sinal), 1, 'e continua um crédito só');

-- Abater no próximo pedido (R$ 1.000,00)
INSERT INTO _r SELECT 'u1', public.abater_credito_no_pedido(
  (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c1'), 'PED-NOVO-1000', 'chave-1', 1000.00);
SELECT is((SELECT (j->>'valor_usado')::numeric FROM _r WHERE n = 'u1'), 300.00, 'abateu o crédito inteiro no pedido novo');
SELECT is((SELECT (j->>'saldo_depois')::numeric FROM _r WHERE n = 'u1'), 0.00, 'saldo do crédito ficou zero');
SELECT is((SELECT valor_usado || '/' || status FROM public.creditos_sinal), '300.00/usado', 'crédito marcado como usado');

-- Repetido: abater de novo não abate duas vezes
SELECT is((public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c1'),
  'PED-NOVO-1000', 'chave-2', 1000.00)->>'repetido')::boolean, true, 'mesmo pedido: devolve o uso, não abate de novo');
SELECT is((SELECT valor_usado || '/' || count(*)::text FROM public.creditos_sinal_uso GROUP BY valor_usado), '300.00/1',
  'um único abatimento gravado');
SELECT is((public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c1'),
  'PED-NOVO-1000', 'chave-1', 1000.00)->>'repetido')::boolean, true, 'mesma chave: devolve o abatimento existente');

-- Limite: crédito maior que o pedido (R$ 300,00 em pedido de R$ 200,00)
INSERT INTO _r SELECT 'c2', public.abrir_credito_de_sinal_cancelado((SELECT sinal_300 FROM _fx), 'cancelou');
INSERT INTO _r SELECT 'u2', public.abater_credito_no_pedido(
  (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c2'), 'PED-200', 'chave-3', 200.00);
SELECT is((SELECT (j->>'valor_usado')::numeric FROM _r WHERE n = 'u2'), 200.00, 'nunca abate mais que o valor do pedido');
SELECT is((SELECT (j->>'saldo_depois')::numeric FROM _r WHERE n = 'u2'), 100.00, 'a sobra fica no crédito do cliente');

-- Limite: crédito igual ao pedido
INSERT INTO _r SELECT 'c3', public.abrir_credito_de_sinal_cancelado((SELECT sinal_outro_cliente FROM _fx), 'cancelou');
INSERT INTO _r SELECT 'u3', public.abater_credito_no_pedido(
  (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c3'), 'PED-IGUAL-150', 'chave-4', 150.00);
SELECT is((SELECT (j->>'valor_usado')::numeric FROM _r WHERE n = 'u3'), 150.00, 'crédito igual ao pedido abate inteiro');
SELECT is((SELECT (j->>'saldo_depois')::numeric FROM _r WHERE n = 'u3'), 0.00, 'sem valor negativo');

-- Crédito de outro cliente (PED-OUTRO): existe um crédito, ligado ao pedido que o originou
SELECT is((SELECT count(*)::int FROM public.creditos_sinal c
            WHERE c.pedido_numero = 'PED-OUTRO'), 1, 'crédito do PED-OUTRO existe (o próprio pedido cancelado)');
SELECT throws_ok($$ SELECT public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c1'),
  'PED-COMPRADO', 'chave-5', 500.00) $$, '23514', 'credito_do_proprio_pedido',
  'não abate o crédito no pedido que o originou');

-- Consertos da conferencia (dinheiro): titulo, valor do pedido, limite por pedido, cliente.
-- a) Título pago não vira crédito (além do pendente já testado acima)
SELECT pg_temp.dono();
INSERT INTO public.contas_receber (id, descricao, valor, valor_recebido, data_vencimento, status, empresa_id, cliente_nome, pedido_numero, user_id)
SELECT gen_random_uuid(), '_t pago', 80, 80, DATE '2031-01-10', 'pago', empresa, '_t Cliente', 'PED-PAGO-80', fin FROM _fx;
SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ SELECT public.abrir_credito_de_sinal_cancelado(
  (SELECT id FROM public.contas_receber WHERE pedido_numero = 'PED-PAGO-80'), 'x') $$,
  '23514', 'titulo_nao_cancelado', 'título pago não gera crédito');
-- b) valor do pedido é obrigatório e positivo (3 argumentos não existe mais: sem default)
SELECT throws_ok($$ SELECT public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c2'),
  'PED-200', 'chave-nula', NULL) $$, '23514', 'valor_do_pedido_invalido', 'valor do pedido nulo é recusado');
SELECT throws_ok($$ SELECT public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c2'),
  'PED-200', 'chave-zero', 0) $$, '23514', 'valor_do_pedido_invalido', 'valor do pedido zero é recusado');
-- d) pedido de outro cliente (mesma empresa) e pedido inexistente
SELECT throws_ok($$ SELECT public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c2'),
  'PED-OUTRO-CLIENTE', 'chave-outro', 1000.00) $$, '23514', 'pedido_de_outro_cliente_ou_inexistente',
  'crédito de um cliente não abate em pedido de outro');
SELECT throws_ok($$ SELECT public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c2'),
  'PED-QUE-NAO-EXISTE', 'chave-fantasma', 1000.00) $$, '23514', 'pedido_de_outro_cliente_ou_inexistente',
  'pedido inexistente não recebe crédito');
-- c) dois créditos no mesmo pedido nunca somam mais que o pedido (PED-DOIS-600 = R$ 600,00)
INSERT INTO _r SELECT 'c4', public.abrir_credito_de_sinal_cancelado((SELECT sinal_500 FROM _fx), 'cancelou');
INSERT INTO _r SELECT 'c5', public.abrir_credito_de_sinal_cancelado((SELECT sinal_200 FROM _fx), 'cancelou');
INSERT INTO _r SELECT 'u4', public.abater_credito_no_pedido(
  (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c4'), 'PED-DOIS-600', 'chave-6', 600.00);
INSERT INTO _r SELECT 'u5', public.abater_credito_no_pedido(
  (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c5'), 'PED-DOIS-600', 'chave-7', 600.00);
SELECT is((SELECT (j->>'valor_usado')::numeric FROM _r WHERE n = 'u4'), 500.00, 'o primeiro crédito abate os R$ 500,00');
SELECT is((SELECT (j->>'valor_usado')::numeric FROM _r WHERE n = 'u5'), 100.00, 'o segundo crédito só abate o que sobrou do pedido');
SELECT is((SELECT (j->>'saldo_depois')::numeric FROM _r WHERE n = 'u5'), 100.00, 'e a sobra fica no crédito do cliente');
SELECT is((SELECT COALESCE(sum(u.valor_usado), 0)::numeric FROM public.creditos_sinal_uso u WHERE u.pedido_numero = 'PED-DOIS-600'),
  600.00, 'os abatimentos no pedido somam exatamente o valor do pedido');
-- mesmo pedido, terceiro crédito: não abate nada (pedido cheio), sem erro
SELECT is((public.abater_credito_no_pedido((SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c1'),
  'PED-DOIS-600', 'chave-8', 600.00)->>'valor_usado')::numeric, 0.00, 'pedido cheio não recebe mais crédito');

-- Erro: falha no meio desfaz tudo
SELECT pg_temp.dono();
UPDATE public.creditos_sinal SET valor = 300, valor_usado = 300, status = 'usado'
 WHERE id = (SELECT (j->>'credito_id')::uuid FROM _r WHERE n = 'c3');
SELECT throws_ok($$ UPDATE public.creditos_sinal SET valor_usado = 999 WHERE valor = 300 $$,
  '23514', NULL, 'uso não pode passar do valor do crédito');
SELECT throws_ok($$ UPDATE public.creditos_sinal SET status = 'usado' WHERE valor = 300 AND status = 'aberto' $$,
  '23514', NULL, 'marcar usado sem abater o valor inteiro também é recusado');

SELECT * FROM finish();
ROLLBACK;
