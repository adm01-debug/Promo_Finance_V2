-- pgTAP: sinal de pedido cancelado DEPOIS da compra vira crédito do cliente (E725).
-- Postgres descartável, dentro de BEGIN/ROLLBACK:
--   psql "$DATABASE_URL" -f supabase/tests/sql/credito_sinal.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
GRANT USAGE ON SCHEMA public TO authenticated;
SELECT plan(24);

CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS fin, gen_random_uuid() AS leitor, gen_random_uuid() AS estranho,
  gen_random_uuid() AS empresa, gen_random_uuid() AS outra,
  gen_random_uuid() AS sinal_comprado, gen_random_uuid() AS sinal_antes_da_compra,
  gen_random_uuid() AS sem_sinal, gen_random_uuid() AS sinal_300, gen_random_uuid() AS sinal_outro_cliente;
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
  (sinal_comprado, 300, 300, 'pago', 'PED-COMPRADO'),
  (sinal_antes_da_compra, 300, 300, 'pago', 'PED-NAO-COMPRADO'),
  (sem_sinal, 900, NULL, 'pendente', 'PED-SEM-SINAL'),
  (sinal_300, 300, 300, 'pago', 'PED-300'),
  (sinal_outro_cliente, 150, 150, 'pago', 'PED-OUTRO')) v(c, v, r, s, p);
UPDATE public.contas_receber SET cliente_id = NULL WHERE pedido_numero IN ('PED-300', 'PED-OUTRO');

-- O Supply avisou que comprou o material dos pedidos comprados.
INSERT INTO public.evento_inbox (evento_id, tipo, origem, ids, dados) VALUES
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-COMPRADO"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-300"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-SEM-SINAL"}'::jsonb),
  (gen_random_uuid(), 'compra.criada', 'supply', '{}'::jsonb, '{"pedido_numero":"PED-OUTRO"}'::jsonb);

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

-- Vazio: sem sinal pago, nenhum crédito e sem erro
SELECT is((public.abrir_credito_de_sinal_cancelado((SELECT sem_sinal FROM _fx), 'x')->>'motivo_sem_credito'),
  'sem_sinal_pago', 'pedido sem sinal pago não gera crédito');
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
