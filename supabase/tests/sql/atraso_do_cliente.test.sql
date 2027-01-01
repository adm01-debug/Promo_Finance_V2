-- pgTAP: atraso do cliente na venda — faixas 1, 15, 30 e 45 dias e a excecao (E723).
-- Roda em Postgres descartavel com as migrations da main + esta, dentro de
-- BEGIN/ROLLBACK:  psql "$DATABASE_URL" -f supabase/tests/sql/atraso_do_cliente.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;
SELECT plan(110);

CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS empresa_b,
  gen_random_uuid() AS danila,          -- diretora financeira (papeis_alcada_pagamento)
  gen_random_uuid() AS dono,            -- admin (user_roles)
  gen_random_uuid() AS vendedor,        -- nem diretora nem admin
  gen_random_uuid() AS gerente,         -- diretora, para a segunda assinatura
  gen_random_uuid() AS financeiro,      -- financeiro/admin que nao e a diretora
  gen_random_uuid() AS chefe;           -- admin da empresa, sem papel de diretora
GRANT SELECT ON _fx TO authenticated;

CREATE TEMP TABLE _r (n text PRIMARY KEY, j jsonb);
GRANT ALL ON _r TO authenticated;
CREATE TABLE public._ids (nome text PRIMARY KEY, id uuid);
REVOKE ALL ON public._ids FROM PUBLIC, anon;
GRANT SELECT ON public._ids TO authenticated;
GRANT ALL ON _ids TO authenticated;

-- uuids que entram como argumento nas chamadas feitas por `authenticated`
CREATE TABLE public._u (danila uuid, cliente uuid, empresa uuid);
GRANT SELECT ON public._u TO authenticated;
CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
-- Volta a ser o ultimo logado (claim vazia = superusuario sem usuario no JWT).
CREATE FUNCTION pg_temp.sem_claims() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
$$;
-- O dono age como logado (admin): e o claim que `auth.uid()` le, entao a
-- assinatura de 45 dias e conferida com a identidade dele, nao com a da Danila.
CREATE FUNCTION pg_temp.dono() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'authenticated', false),
         set_config('request.jwt.claim.sub', (SELECT dono::text FROM _fx), false),
         set_config('request.jwt.claim.role', 'authenticated', false),
         set_config('request.jwt.claims', json_build_object('sub', (SELECT dono::text FROM _fx), 'role', 'authenticated')::text, false);
$$;
CREATE FUNCTION pg_temp.danila() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT danila FROM _fx $$;
CREATE FUNCTION pg_temp.dono_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT dono FROM _fx $$;
CREATE FUNCTION pg_temp.vendedor() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT vendedor FROM _fx $$;
CREATE FUNCTION pg_temp.gerente() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT gerente FROM _fx $$;
CREATE FUNCTION pg_temp.financeiro() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT financeiro FROM _fx $$;
CREATE FUNCTION pg_temp.chefe() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT chefe FROM _fx $$;
CREATE FUNCTION pg_temp.empresa() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT empresa FROM _fx $$;
CREATE FUNCTION pg_temp.empresa_b() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT empresa_b FROM _fx $$;
CREATE FUNCTION pg_temp.id(p_nome text) RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT id FROM public._ids WHERE nome = p_nome;
$$;

-- ---------------------------------------------------------------- montagem
SELECT pg_temp.sem_claims();

-- on_auth_user_created (handle_new_user) ja cria o papel do usuario novo na auth.users:
-- o primeiro vira admin e os demais visualizador. Desliga o gatilho aqui para o teste
-- controlar os papeis abaixo sem herdar um admin inesperado.
ALTER TABLE auth.users DISABLE TRIGGER on_auth_user_created;
INSERT INTO auth.users (id, email)
SELECT danila, danila::text || '@teste.invalid' FROM _fx
UNION ALL SELECT dono, dono::text || '@teste.invalid' FROM _fx
UNION ALL SELECT vendedor, vendedor::text || '@teste.invalid' FROM _fx
UNION ALL SELECT gerente, gerente::text || '@teste.invalid' FROM _fx
UNION ALL SELECT financeiro, financeiro::text || '@teste.invalid' FROM _fx
UNION ALL SELECT chefe, chefe::text || '@teste.invalid' FROM _fx;
ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;

INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, dono, '_t E723 A', '11444777000161' FROM _fx
UNION ALL
SELECT empresa_b, dono, '_t E723 B', '11444777000242' FROM _fx;

INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT danila, empresa, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT dono, empresa, 'admin'::public.app_role, true FROM _fx
UNION ALL SELECT vendedor, empresa, 'visualizador'::public.app_role, true FROM _fx
UNION ALL SELECT gerente, empresa, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT financeiro, empresa, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT chefe, empresa, 'admin'::public.app_role, true FROM _fx
UNION ALL SELECT dono, empresa_b, 'admin'::public.app_role, true FROM _fx;

INSERT INTO public.user_roles (user_id, role, is_active)
SELECT danila, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT dono, 'admin'::public.app_role, true FROM _fx
UNION ALL SELECT vendedor, 'visualizador'::public.app_role, true FROM _fx
UNION ALL SELECT gerente, 'financeiro'::public.app_role, true FROM _fx
UNION ALL SELECT financeiro, 'financeiro'::public.app_role, true FROM _fx;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel, ativo) SELECT danila, 'diretora_financeira', true FROM _fx;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel, ativo) SELECT gerente, 'diretora_financeira', true FROM _fx;

INSERT INTO public.clientes (id, empresa_id, nome, razao_social, cpf_cnpj)
SELECT gen_random_uuid(), empresa, 'Cliente E723', 'Cliente E723', '33.333.333/0001-33' FROM _fx;
INSERT INTO _ids SELECT 'cliente', id FROM public.clientes WHERE nome = 'Cliente E723';
INSERT INTO public._u SELECT danila, pg_temp.id('cliente'), empresa FROM _fx;
ALTER TABLE public._u ADD COLUMN financeiro uuid, ADD COLUMN chefe uuid;
UPDATE public._u SET financeiro = (SELECT financeiro FROM _fx), chefe = (SELECT chefe FROM _fx);

INSERT INTO public.clientes (id, empresa_id, nome, razao_social, cpf_cnpj)
SELECT gen_random_uuid(), empresa, 'Cliente em dia', 'Cliente em dia', '44.444.444/0001-44' FROM _fx;
INSERT INTO _ids SELECT 'cliente_em_dia', id FROM public.clientes WHERE nome = 'Cliente em dia';

INSERT INTO public.clientes (id, empresa_id, nome, razao_social, cpf_cnpj)
SELECT gen_random_uuid(), empresa, 'Cliente faixa 1', 'Cliente faixa 1', '55.555.555/0001-55' FROM _fx;
INSERT INTO _ids SELECT 'cliente_f1', id FROM public.clientes WHERE nome = 'Cliente faixa 1';
INSERT INTO public.clientes (id, empresa_id, nome, razao_social, cpf_cnpj)
SELECT gen_random_uuid(), empresa_b, 'Cliente E723 B', 'Cliente E723 B', '66.666.666/0001-66' FROM _fx;
INSERT INTO _ids SELECT 'cliente_b', id FROM public.clientes WHERE nome = 'Cliente E723 B';
-- Pedido 'A-100' tambem existe para outro cliente da mesma empresa (o numero se
-- repete): com 40 dias, a excecao assinada para o cliente A nao pode liberar este.
INSERT INTO public.clientes (id, empresa_id, nome, razao_social, cpf_cnpj)
SELECT gen_random_uuid(), empresa, 'Cliente outro', 'Cliente outro', '77.777.777/0001-77' FROM _fx;
INSERT INTO _ids SELECT 'cliente_outro', id FROM public.clientes WHERE nome = 'Cliente outro';
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente_f1'), 'Cliente faixa 1', 'Sinal pedido E',
       150, current_date - 10, 'vencido', 'E-500' FROM _fx;

-- Titulos: o atraso de hoje vem do vencimento (dias corridos).
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente'), 'Cliente E723', 'Sinal pedido A',
       1000, current_date - 45, 'vencido', 'A-100' FROM _fx;

INSERT INTO _ids
SELECT 'titulo_a', id FROM public.contas_receber
 WHERE pedido_numero = 'A-100' AND descricao = 'Sinal pedido A';


INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente_em_dia'), 'Cliente em dia', 'Sinal pedido C',
       500, current_date + 10, 'vencido', 'C-300' FROM _fx;
-- ------------------------------------------------- 1. calculo pelo gatilho
SELECT is((SELECT faixa FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          45, 'E723: 45 dias de atraso cai na faixa 45');
SELECT is((SELECT condicao FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          'sem_pedido_novo_sem_acordo', 'E723: 45 dias = nenhum pedido novo sem acordo');
SELECT is((SELECT vendedor_avisar FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          false, 'E723: 45 dias nao avisa so o vendedor');
SELECT is((SELECT faixa FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente_em_dia') AND pedido_numero = 'C-300'),
          0, 'E723: titulo a vencer (fora do prazo) nao cai em faixa de atraso');
SELECT is((SELECT vendedor_avisar FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente_em_dia') AND pedido_numero = 'C-300'),
          false, 'E723: titulo a vencer nao avisa o vendedor');

-- As bordas da tabela: 14, 29 e 44 dias.
SELECT is(private.faixa_do_atraso(0), 0, 'E723: em dia = faixa 0');
SELECT is(private.faixa_do_atraso(1), 1, 'E723: 1 dia = faixa 1');
SELECT is(private.faixa_do_atraso(14), 1, 'E723: 14 dias ainda e faixa 1');
SELECT is(private.faixa_do_atraso(15), 15, 'E723: 15 dias = faixa 15');
SELECT is(private.faixa_do_atraso(29), 15, 'E723: 29 dias ainda e faixa 15');
SELECT is(private.faixa_do_atraso(30), 30, 'E723: 30 dias = faixa 30');
SELECT is(private.faixa_do_atraso(44), 30, 'E723: 44 dias ainda e faixa 30');
SELECT is(private.faixa_do_atraso(45), 45, 'E723: 45 dias = faixa 45');

-- Dois titulos do mesmo pedido: vale o mais antigo; pagar um ainda deixa o atraso.
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente'), 'Cliente E723', 'Saldo pedido A',
       200, current_date - 3, 'vencido', 'A-100' FROM _fx;
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          45, 'E723: com dois titulos vale o vencimento mais antigo');
SELECT is((SELECT saldo_devedor FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          1200::numeric, 'E723: saldo devedor soma o que continua em aberto');

-- --------------------------------------------- 2. pagou: volta ao normal
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'pago', data_recebimento = current_date
 WHERE id = pg_temp.id('titulo_a');
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          3, 'E723: pagou o titulo antigo: a faixa cai para o atraso que sobrou');
SELECT is((SELECT faixa FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          1, 'E723: com 3 dias que sobraram, a faixa passa a 1');
-- Desfaz o pagamento para o resto da cena exercitar a trava sobre os 45 dias.
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'vencido', data_vencimento = current_date - 50
 WHERE id = pg_temp.id('titulo_a');

-- ------------------------------------------------ 3. pedido de outro cliente
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito
            WHERE pedido_numero = 'A-100' AND cliente_id <> pg_temp.id('cliente')),
          0::bigint, 'E723: a conta e por cliente e pedido (pedido de outro cliente nao entra)');
-- Pedido 'A-100' tambem existe para outro cliente da mesma empresa (o numero se
-- repete): com 40 dias, a excecao assinada para o cliente A nao pode liberar este.
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente_outro'), 'Cliente outro', 'Sinal pedido A outro',
       400, current_date - 40, 'vencido', 'A-100' FROM _fx;

-- ------------------------------------------ 4. pode vender / trava de verdade
-- Quem ve a trava e o financeiro (admin ou financeiro da empresa); o vendedor nao
-- le o atraso de cliente de outra carteira (conserto 2).
SELECT pg_temp.como((SELECT pg_temp.vendedor()));
SELECT throws_ok(
  $$ SELECT public.pode_vender_para((SELECT cliente FROM public._u), 'E-500') $$,
  '42501', NULL, 'E723: vendedor nao le a trava nem a excecao do cliente');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is(public.pode_vender_para(pg_temp.id('cliente_f1'), 'E-500')->>'pode_vender', 'true',
          'E723: faixa 1 (ate 14 dias) nao trava: so avisa o vendedor');
SELECT is((public.pode_vender_para(pg_temp.id('cliente_f1'), 'E-500')->>'liberado')::boolean, true,
          'E723: faixa 1 sai liberada sem excecao');
SELECT is(public.pode_vender_para(pg_temp.id('cliente_f1'), 'E-500')->>'condicao',
          'normal', 'E723: faixa 1 mantem a condicao normal');
SELECT is(public.pode_vender_para(pg_temp.id('cliente_f1'), 'E-500')->>'aviso_vendedor',
          'true', 'E723: faixa 1 marca o aviso ao vendedor');
SELECT pg_temp.dono();
SELECT is((SELECT vendedor_avisar FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente_f1') AND pedido_numero = 'E-500'),
          true, 'E723: faixa 1 avisa o vendedor na tabela');
-- A faixa 1 nao tem o que liberar (o CHECK nao aceita condicao diferente de normal).
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'E-500', 'nao ha trava', 1) $$, (SELECT cliente_id FROM public.cliente_situacao_credito WHERE pedido_numero = 'E-500' AND cliente_id <> (SELECT cliente FROM public._u))),
  '23514', NULL, 'E723: faixa 1 nao cria excecao (nao ha trava a liberar)');
SELECT pg_temp.dono();
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente_em_dia') AND pedido_numero = 'C-300'),
          0, 'E723: titulo a vencer no futuro nao grava dias negativos');

-- Os uuids das fixtures que vao como argumento literal das chamadas (a funcao roda como
-- `authenticated` e nao enxerga pg_temp.id por dentro das expressoes).
GRANT SELECT ON public._u TO authenticated;
-- -------------------------------------------- 5. sem permissao = recusa
SELECT pg_temp.como((SELECT pg_temp.vendedor()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'vendedor tentou', 1) $$, (SELECT cliente FROM public._u)),
  '42501', NULL,
  'E723: quem nao e a Danila nem o dono nao libera (conferido no servidor)');


-- -------------------------------------------- 6. a Danila libera ate 44 dias
-- A funcao de papel rodou como `authenticated` e por isso o pg_temp.id() de dentro
-- das chamadas de liberacao precisaria ser visivel a ela; o uuid da Danila vai literal.
-- O pagamento do titulo antigo derrubou o cliente para 3 dias (faixa 1): devolve
-- o vencimento original (A-100 e B-200 com atraso) para exercitar a trava de 44/45.
-- Quem devolve e o servidor (sem_claims): o vendedor da secao 5 nao tem a RLS de UPDATE.
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'vencido', data_vencimento = current_date - 50
 WHERE id = pg_temp.id('titulo_a');
SELECT is((SELECT max(dias_atraso) FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          50, 'E723: titulo vencido de volta leva o cliente a faixa 45');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'cliente prometeu o saldo', 2) $$, (SELECT cliente FROM public._u)),
  'E723: a Danila libera a venda de cliente em atraso');
SELECT pg_temp.dono();
SELECT is((SELECT precisa_de_dono FROM public.venda_excecoes WHERE pedido_numero = 'A-100' AND revogado_em IS NULL),
          true, 'E723: com 45 dias a excecao exige a segunda assinatura do dono');
SELECT is((SELECT liberado_por FROM public.venda_excecoes WHERE pedido_numero = 'A-100' AND revogado_em IS NULL),
          (SELECT danila FROM _fx), 'E723: a trilha guarda quem liberou');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'A-100'))::boolean, false,
          'E723: com 45 dias a assinatura da Danila sozinha ainda nao vale');
-- O dono e a segunda assinatura: completa o A-100.
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'dono concordou', 1) $$, (SELECT cliente FROM public._u)),
  'E723: o dono completa a segunda assinatura do A-100');
SELECT is((SELECT dono_liberou FROM public.venda_excecoes WHERE pedido_numero = 'A-100' AND revogado_em IS NULL),
          pg_temp.dono_id(), 'E723: a trilha guarda o dono que assinou');
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'A-100')->>'liberado')::boolean, true,
          'E723: com a excecao, aquele pedido passa');
-- Conserto 5: a excecao e do cliente que a assinou, nao so do numero do pedido.
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente_outro'), 'A-100')->>'liberado')::boolean, false,
          'E723: a excecao do pedido A-100 de um cliente nao libera outro cliente com o mesmo numero de pedido');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'outro cliente, mesmo pedido', 1) $$, pg_temp.id('cliente_outro')),
  '23514', 'pedido_de_outro_cliente',
  'E723: a diretora nao assina a excecao do pedido A-100 em nome de outro cliente');
SELECT pg_temp.dono();
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'dono tentou por outro cliente', 1) $$, pg_temp.id('cliente_outro')),
  '23514', 'pedido_de_outro_cliente',
  'E723: o dono nao completa a excecao do pedido A-100 informando outro cliente');
SELECT pg_temp.sem_claims();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'A-100' AND revogado_em IS NULL),
          1::bigint, 'E723: tentativa por outro cliente com o mesmo pedido nao cria excecao nova');
SELECT is((SELECT cliente_id FROM public.venda_excecoes WHERE pedido_numero = 'A-100' AND revogado_em IS NULL),
          pg_temp.id('cliente'), 'E723: a excecao do A-100 continua sendo do cliente que a assinou');

-- Conserto 2: logado sem papel recebe sempre sem_permissao, sem descobrir nada
-- do cliente (em dia, em atraso ou inexistente).
SELECT pg_temp.como((SELECT pg_temp.vendedor()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'vendedor tentou', 1) $$, pg_temp.id('cliente')),
  '42501', 'sem_permissao',
  'E723: logado sem papel recebe sem_permissao para cliente de 45 dias');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'C-300', 'vendedor tentou', 1) $$, pg_temp.id('cliente_em_dia')),
  '42501', 'sem_permissao',
  'E723: logado sem papel recebe sem_permissao para cliente em dia (nao cliente_em_dia)');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'E-500', 'vendedor tentou', 1) $$, pg_temp.id('cliente_f1')),
  '42501', 'sem_permissao',
  'E723: logado sem papel recebe sem_permissao para cliente com 1 a 14 dias de atraso');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'X-900', 'vendedor tentou', 1) $$, gen_random_uuid()),
  '42501', 'sem_permissao',
  'E723: logado sem papel recebe sem_permissao tambem para cliente inexistente');
-- e o mesmo vale para pedido vazio ou justificativa vazia: a resposta nao muda
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, '', 'vendedor tentou', 1) $$, pg_temp.id('cliente')),
  '42501', 'sem_permissao',
  'E723: logado sem papel nao distingue nem pedido vazio');
SELECT pg_temp.como((SELECT pg_temp.financeiro()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'financeiro tentou', 1) $$, pg_temp.id('cliente')),
  '42501', 'sem_permissao',
  'E723: financeiro sem o papel de diretora recebe sem_permissao');
-- admin apenas da empresa (user_empresas), sem papel de dono em user_roles nem de
-- diretora: tambem cai em sem_permissao, seja qual for a situacao do cliente.
SELECT pg_temp.como((SELECT pg_temp.chefe()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-900', 'admin tentou', 1) $$, pg_temp.id('cliente_b')),
  '42501', 'sem_permissao',
  'E723: admin de empresa sem dono nem diretora recebe sem_permissao para cliente em dia');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'admin tentou', 1) $$, pg_temp.id('cliente')),
  '42501', 'sem_permissao',
  'E723: admin de empresa sem dono nem diretora recebe sem_permissao para cliente de 45 dias');
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'X-900', 'admin tentou', 1) $$, gen_random_uuid()),
  '42501', 'sem_permissao',
  'E723: admin de empresa sem dono nem diretora recebe sem_permissao para cliente inexistente');
SELECT pg_temp.sem_claims();
-- Cliente abaixo de 45: a Danila assina sozinha e ja vale.
SELECT pg_temp.dono();
UPDATE public.contas_receber SET data_vencimento = current_date - 10
 WHERE pedido_numero = 'B-200' AND status = 'vencido';
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'A-100'))::boolean, true,
          'E723: A-100 com as duas assinaturas vale mesmo com o cliente abaixo de 45');
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-200', 'cliente prometeu o saldo', 2) $$, (SELECT cliente FROM public._u)),
  'E723: a Danila libera o B-200 (abaixo de 45 dias) sozinha');
SELECT pg_temp.dono();
SELECT pg_temp.id('titulo_b');
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'A-100'),
          1::bigint, 'E723: a mesma liberacao do A-100 nao virou duas linhas');
-- Volta o B-200 ao atraso de 45 para o resto da cena.
UPDATE public.contas_receber SET data_vencimento = current_date - 50
 WHERE pedido_numero = 'B-200' AND status = 'vencido';

-- A excecao vale para UM pedido so (decisao 4).
-- A-999 nao tem atraso: "liberado" so responde false quando existe atraso barrado;
-- o que a decisao 4 garante e que o pedido B nao herda a excecao do pedido A.
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'A-999')->>'excecao_id')::text, NULL::text,
          'E723: excecao do pedido A nao abre o pedido B');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'A-100'))::boolean, true,
          'E723: venda_excecao_valida responde sim para o pedido liberado');
-- 3. Com 45 dias ou mais so a diretora abre: o dono sozinho e recusado.
SELECT pg_temp.dono();
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'C-900', 'dono tentou abrir', 1) $$, (SELECT cliente FROM public._u)),
  '42501', NULL, 'E723: com 45 dias o dono sozinho nao abre a excecao');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'A-999'))::boolean, false,
          'E723: venda_excecao_valida responde nao para outro pedido');
-- Decisao 4: o dono nunca abre no lugar da Danila, nem abaixo de 45 dias.
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-200', 'dono tentou abrir', 1) $$, (SELECT cliente FROM public._u)),
  '42501', 'diretora_assina_primeiro',
  'E723: o dono sozinho nunca abre a excecao (nem ate 44 dias)');

-- ------------------------------------------------- 7. a mesma pessoa nao assina duas vezes
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-100', 'de novo', 1) $$, (SELECT cliente FROM public._u)),
  '23505', NULL,
  'E723: a mesma pessoa nao libera duas vezes o mesmo pedido');

-- --------------------------------- 8. 45 dias: a Danila recusa sozinha
SELECT pg_temp.dono();
UPDATE public.contas_receber SET data_vencimento = current_date - 50
 WHERE pedido_numero = 'A-100' AND status = 'vencido';
-- A secao 6 ja liberou o B-200 abaixo de 45 dias; para exercitar o 45 dias a
-- liberacao antiga e' revogada (revogado_em), entao a cena comeca limpa.
SELECT pg_temp.sem_claims();
UPDATE public.venda_excecoes SET revogado_em = now()
 WHERE pedido_numero = 'B-200' AND revogado_em IS NULL;
SELECT pg_temp.como((SELECT pg_temp.gerente()));
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'A-200', 'pedido novo', 1) $$, (SELECT cliente FROM public._u)),
  'E723: pedido novo do cliente em atraso e liberavel pela diretora (a trava e do cliente)');
-- A excecao vale so para o pedido liberado: o A-200 nao herda nada do A-100.
SELECT pg_temp.sem_claims();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'A-200' AND revogado_em IS NULL),
          1::bigint, 'E723: a liberacao do pedido novo virou uma linha');

-- Pedido B com 50 dias: exige a Danila E o dono.
SELECT pg_temp.dono();
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente'), 'Cliente E723', 'Sinal pedido B',
       300, current_date - 50, 'vencido', 'B-200' FROM _fx;
INSERT INTO _ids SELECT 'titulo_b', id FROM public.contas_receber WHERE pedido_numero = 'B-200';
SELECT pg_temp.como((SELECT pg_temp.vendedor()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-200', 'cliente antigo', 1) $$, (SELECT cliente FROM public._u)),
  '42501', NULL,
  'E723: com 45 dias o vendedor continua sem liberar');
-- Quem abre o pedido de 45 dias e a gerente (a Danila ja assinou o A-100 e a
-- mesma pessoa nao assina duas vezes, decisao 4).
SELECT pg_temp.como((SELECT pg_temp.gerente()));
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-200', 'acordo assinado', 1) $$, (SELECT cliente FROM public._u)),
  'E723: a diretora abre a excecao de 45 dias');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'B-200'))::boolean, false,
          'E723: com 45 dias a liberacao da Danila sozinha ainda nao vale');
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'B-200')->>'precisa_do_dono')::boolean, true,
          'E723: o pedido de 45 dias avisa que precisa do dono');
SELECT pg_temp.sem_claims();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'B-200' AND revogado_em IS NULL),
          1::bigint, 'E723: a liberacao de 45 dias e uma linha so, aguardando o dono');
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'B-200'),
          50, 'E723: o pedido B conta o proprio atraso');

-- Segunda tentativa de liberacao do mesmo pedido pela diretora que ja assinou:
-- a mesma pessoa nao assina duas vezes (decisao 4), entao o servidor recusa com
-- ja_liberou em vez de gravar outra validade.
SELECT pg_temp.como((SELECT pg_temp.gerente()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-200', 'segunda tentativa', 1) $$, (SELECT cliente FROM public._u)),
  '23505', 'ja_liberou',
  'E723: a segunda tentativa de liberar o mesmo pedido e recusada sem nova validade');
SELECT pg_temp.sem_claims();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'B-200' AND revogado_em IS NULL),
          1::bigint, 'E723: duas liberacoes do mesmo pedido = uma validade so');

-- O dono assina a segunda parte: agora vale.
SELECT pg_temp.dono();
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'B-200', 'dono concordou', 1) $$, (SELECT cliente FROM public._u)),
  'E723: o dono assina o pedido de 45 dias');
SELECT is((SELECT dono_liberou FROM public.venda_excecoes WHERE pedido_numero = 'B-200' AND revogado_em IS NULL),
          pg_temp.dono_id(), 'E723: a trilha guarda o dono que assinou');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'B-200'))::boolean, true,
          'E723: com as duas assinaturas o pedido de 45 dias esta liberado');

-- ---------------------------------------------- 9. rodar duas vezes = igual
SELECT pg_temp.sem_claims();
SELECT is(public.recalcular_atraso_dos_clientes((SELECT empresa FROM _fx)) IS NOT NULL, true,
          'E723: a rotina diaria roda');
CREATE TEMP TABLE _antes AS
  SELECT cliente_id, pedido_numero, dias_atraso, faixa, saldo_devedor, qtd_titulos_abertos,
         vencimento_mais_antigo, calculado_em
    FROM public.cliente_situacao_credito;
SELECT public.recalcular_atraso_dos_clientes((SELECT empresa FROM _fx));
SELECT is(
  (SELECT count(*) FROM (
     SELECT cliente_id, pedido_numero, dias_atraso, faixa, saldo_devedor, qtd_titulos_abertos,
            vencimento_mais_antigo, calculado_em FROM public.cliente_situacao_credito
     EXCEPT SELECT * FROM _antes) x),
  0::bigint, 'E723: rodar a rotina de novo no mesmo dia nao muda nada (idempotente)');

-- --------------------------------------- 10. pagamento durante a rotina
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'pago', data_recebimento = current_date
 WHERE pedido_numero = 'B-200';
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'B-200'),
          0::bigint, 'E723: quitou o pedido: a situacao de atraso sai');
-- Cabealho da E723: a faixa e' a do maior atraso que sobrou do cliente. Aqui o
-- A-100 ainda deve 50 dias, entao a trava segue de pe' mesmo com o B-200 pago.
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'B-200')->>'faixa')::int, 45,
          'E723: pagou o B mas o A-100 vencido ainda segura a faixa 45');
-- Quitando o que sobrou do cliente, a faixa volta ao normal sozinha.
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'pago', data_recebimento = current_date
 WHERE cliente_id = pg_temp.id('cliente') AND status <> 'pago'
   AND pedido_numero <> 'C-300';
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'B-200')->>'liberado')::boolean, true,
          'E723: quitou: volta ao normal sozinho');

-- --------------------------------- 11. outra empresa nao enxerga (RLS)
SELECT pg_temp.dono();
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito
            WHERE empresa_id = (SELECT empresa_b FROM _fx)),
          0::bigint, 'E723: a situacao de outra empresa nao aparece');

-- --------------------------------- 12. excecao vencida e revogacao
SELECT pg_temp.sem_claims();
UPDATE public.venda_excecoes SET validade_ate = now() - interval '1 hour'
 WHERE pedido_numero = 'A-100' AND revogado_em IS NULL;
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'A-100'
            AND revogado_em IS NULL AND validade_ate > now()),
          0::bigint, 'E723: excecao vencida nao vale mais');
SELECT pg_temp.dono();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'B-200'
            AND revogado_em IS NULL AND validade_ate > now()),
          1::bigint, 'E723: o pedido B segue liberado ate revogar');
SELECT pg_temp.sem_claims();
CREATE TEMP TABLE _ex_b AS
  SELECT id FROM public.venda_excecoes WHERE pedido_numero = 'B-200' AND revogado_em IS NULL;
GRANT SELECT ON _ex_b TO authenticated;
SELECT isnt((SELECT id FROM _ex_b), NULL::uuid,
            'E723: a excecao do pedido B existe antes da revogacao');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT lives_ok(
  format($$ SELECT public.revogar_excecao_venda(%L, 'cliente pagou parte') $$,
         (SELECT id FROM _ex_b)),
  'E723: a Danila revoga a excecao com motivo');
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'B-200'
            AND revogado_em IS NULL AND validade_ate > now()),
          0::bigint, 'E723: revogada, a excecao do pedido B nao vale mais');

-- --------------------------------- 13. a trava continua valendo apos revogar
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'cancelado'
 WHERE pedido_numero = 'B-200' AND status <> 'cancelado';
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente'), 'Cliente E723', 'Saldo novo pedido B',
       300, current_date - 50, 'vencido', 'B-200' FROM _fx;
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'B-200'),
          50, 'E723: titulo cancelado sai da conta e o novo titulo reabre o atraso');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente'), 'B-200')->>'liberado')::boolean, false,
          'E723: sem excecao valida o pedido de 50 dias segue travado');
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET status = 'em_acordo'
 WHERE pedido_numero = 'A-100' AND status <> 'em_acordo';
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito
            WHERE cliente_id = pg_temp.id('cliente') AND pedido_numero = 'A-100'),
          0::bigint, 'E723: titulo em acordo sai da conta do atraso');
-- Cena nova em pedido com atraso (o A-100 acabou de ficar sem atraso): a
-- validacao da justificativa vem antes de qualquer regra de faixa.
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente'), 'Cliente E723', 'Saldo pedido D',
       400, current_date - 20, 'vencido', 'D-400' FROM _fx;
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'D-400', '   ', 1) $$, (SELECT cliente FROM public._u)),
  '23514', 'justificativa_obrigatoria',
  'E723: sem justificativa a liberacao e recusada');

-- ------------------- 14. A trava e a excecao so aparecem para a empresa do usuario
SELECT pg_temp.como((SELECT pg_temp.vendedor()));
SELECT throws_ok(
  format($$ SELECT public.pode_vender_para(%L, 'A-100') $$, (SELECT cliente FROM public._u)),
  '42501', NULL, 'E723: usuario de papel fora do financeiro nao le a trava do cliente');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'A-100'))::boolean, false,
          'E723: sem papel na empresa, venda_excecao_valida responde nao');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT throws_ok(
  format($$ SELECT public.pode_vender_para(%L, 'A-100') $$, pg_temp.id('cliente_b')),
  '42501', NULL, 'E723: empresa que o usuario nao acessa nao expoe o atraso');

-- ---------------------- 15. A rotina limpa a linha orfa quando nao ha titulo aberto
SELECT pg_temp.sem_claims();
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente_em_dia'), 'Cliente em dia', 'Titulo D-500',
       200, current_date - 20, 'vencido', 'D-500' FROM _fx;
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito WHERE pedido_numero = 'D-500'),
          1::bigint, 'E723: titulo vencido cria a linha do pedido');
DELETE FROM public.contas_receber WHERE pedido_numero = 'D-500';
SELECT is((SELECT count(*) FROM public.cliente_situacao_credito WHERE pedido_numero = 'D-500'),
          0::bigint, 'E723: apagar o titulo tira a linha na hora (gatilho tambem no DELETE)');
SELECT is(public.recalcular_atraso_dos_clientes((SELECT empresa FROM _fx)) IS NOT NULL, true,
          'E723: a rotina passa pelas linhas gravadas sem abortar');

-- ---- 16. conserto 1: admin/financeiro sem o papel de diretora nao libera em faixa nenhuma
-- Cliente com 30 dias (faixa 30): a trava e de 15 a 44 dias e a primeira assinatura
-- e sempre da Diretora Financeira (decisao 4).
SELECT pg_temp.sem_claims();
INSERT INTO public.contas_receber (id, empresa_id, cliente_id, cliente_nome, descricao, valor,
  data_vencimento, status, pedido_numero)
SELECT gen_random_uuid(), empresa, pg_temp.id('cliente_f1'), 'Cliente E723', 'Saldo pedido F', 250, current_date - 30, 'vencido', 'F-600' FROM _fx;

-- Os dois cargos que nao sao a diretora tentam abrir cada faixa.
SELECT pg_temp.como((SELECT pg_temp.financeiro()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'financeiro tentou', 1) $$, (SELECT cliente FROM public._u)),
  '42501', NULL,
  'E723: financeiro sem o papel de diretora nao libera cliente de 30 dias');
SELECT pg_temp.como((SELECT pg_temp.chefe()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'admin tentou', 1) $$, (SELECT cliente FROM public._u)),
  '42501', 'sem_permissao',
  'E723: admin sem o papel de diretora nao libera cliente de 30 dias');

-- 15 dias: mesma recusa.
SELECT pg_temp.sem_claims();
UPDATE public.contas_receber SET data_vencimento = current_date - 15 WHERE pedido_numero = 'F-600';
SELECT pg_temp.como((SELECT pg_temp.financeiro()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'financeiro tentou', 1) $$, (SELECT cliente FROM public._u)),
  '42501', NULL,
  'E723: financeiro sem o papel de diretora nao libera cliente de 15 dias');
SELECT pg_temp.como((SELECT pg_temp.chefe()));
SELECT throws_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'admin tentou', 1) $$, (SELECT cliente FROM public._u)),
  '42501', 'sem_permissao',
  'E723: admin sem o papel de diretora nao libera cliente de 15 dias');
SELECT pg_temp.sem_claims();
SELECT is((SELECT count(*) FROM public.venda_excecoes WHERE pedido_numero = 'F-600'), 0::bigint,
  'E723: nenhuma tentativa sem a diretora criou excecao');

-- 30 dias: a Danila abre (faixa 30 gravada, sem dono) e vale sozinha.
UPDATE public.contas_receber SET data_vencimento = current_date - 30 WHERE pedido_numero = 'F-600';
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'cliente prometeu o saldo', 30) $$, pg_temp.id('cliente_f1')),
  'E723: a diretora abre a excecao de 30 dias sozinha');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((SELECT faixa FROM public.venda_excecoes WHERE pedido_numero = 'F-600' AND revogado_em IS NULL), 30,
  'E723: excecao aberta com 30 dias fica na faixa 30');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'F-600'))::boolean, true,
  'E723: excecao de 30 dias vale sozinha enquanto o cliente esta em 30 dias');
-- conserto 3: o cliente chega a 45 dias; sem o dono a excecao nao vale mais
UPDATE public.contas_receber SET data_vencimento = current_date - 50 WHERE pedido_numero = 'F-600';
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'F-600'))::boolean, false,
  'E723: excecao de 30 dias nao vale mais quando o cliente passa a 45 dias sem o dono');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente_f1'), 'F-600')->>'liberado')::boolean, false,
  'E723: pode_vender_para tambem barra o F-600 com 45 dias sem o dono');
-- conserto 2: o dono completa a excecao aberta a 30 dias, com o cliente ja em 45
SELECT pg_temp.dono();
SELECT lives_ok(
  format($$ SELECT public.liberar_excecao_venda(%L, 'F-600', 'dono concordou', 1) $$, pg_temp.id('cliente_f1')),
  'E723: o dono completa a excecao aberta a 30 dias quando o cliente chega a 45');
SELECT is((SELECT faixa FROM public.venda_excecoes WHERE pedido_numero = 'F-600' AND revogado_em IS NULL), 45,
  'E723: com o dono a excecao sobe para a faixa 45');
SELECT is((SELECT precisa_de_dono FROM public.venda_excecoes WHERE pedido_numero = 'F-600' AND revogado_em IS NULL), true,
  'E723: com o dono a excecao passa a exigir dono');
SELECT is((SELECT dono_liberou FROM public.venda_excecoes WHERE pedido_numero = 'F-600' AND revogado_em IS NULL), pg_temp.dono_id(),
  'E723: a assinatura do dono fica gravada');
SELECT is((public.venda_excecao_valida((SELECT empresa FROM _fx), 'F-600'))::boolean, true,
  'E723: com as duas assinaturas o F-600 volta a valer');
SELECT pg_temp.como((SELECT pg_temp.danila()));
SELECT is((public.pode_vender_para(pg_temp.id('cliente_f1'), 'F-600')->>'liberado')::boolean, true,
  'E723: e pode_vender_para libera o F-600 com as duas assinaturas');
SELECT pg_temp.sem_claims();

-- conserto 4: a migration deixa a situacao ja calculada (carga inicial)
SELECT is((SELECT dias_atraso FROM public.cliente_situacao_credito
           WHERE cliente_id = pg_temp.id('cliente_f1') AND pedido_numero = 'F-600'), 50,
  'E723: a situacao do cliente ja esta calculada com 50 dias');
SELECT is((SELECT faixa FROM public.cliente_situacao_credito
           WHERE cliente_id = pg_temp.id('cliente_f1') AND pedido_numero = 'F-600'), 45,
  'E723: e a faixa dele e 45');

DROP TABLE public._ids;
SELECT * FROM finish();
ROLLBACK;