-- ============================================================
-- pgTAP: quem pede aprovação numa conta não fica marcado como pedinte nas outras
-- (migration 20261231230000_pedinte_vale_so_na_conta_dele.sql)
--
-- Antes da correção, `private.pediu_a_conta` comparava com `IN (s.user_id, s.solicitado_por)` sem
-- limitar a solicitação à conta consultada: o pedido de UMA conta marcava a pessoa em todas — e a
-- Diretora Financeira, se tivesse pedido uma conta qualquer, era barrada em todas as outras.
--   psql "$DATABASE_URL" -f supabase/tests/sql/pediu_a_conta_nao_vaza_para_outra_conta.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(7);

SELECT gen_random_uuid()::text AS compras, gen_random_uuid()::text AS dora, gen_random_uuid()::text AS ana,
       gen_random_uuid()::text AS empresa, gen_random_uuid()::text AS conta_a, gen_random_uuid()::text AS conta_b,
       gen_random_uuid()::text AS forn \gset

INSERT INTO auth.users (id, email) VALUES (:'compras'::uuid, 'compras@teste.invalid'), (:'dora'::uuid, 'dora@teste.invalid'), (:'ana'::uuid, 'ana@teste.invalid');
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) VALUES (:'empresa'::uuid, :'compras'::uuid, '_t pedinte', '11444777000161');
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) VALUES (:'dora'::uuid, :'empresa'::uuid, 'financeiro', true), (:'ana'::uuid, :'empresa'::uuid, 'financeiro', true);
INSERT INTO public.user_roles (user_id, role, is_active) VALUES (:'dora'::uuid, 'financeiro', true), (:'ana'::uuid, 'financeiro', true);
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) VALUES (:'forn'::uuid, '_t pedinte forn', '20000001000141', :'empresa'::uuid);

-- As duas contas lançadas por compras; só a conta A tem solicitação, pedida por dora.
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
VALUES (:'conta_a'::uuid, '_t A', 100, current_date, 'pendente', :'empresa'::uuid, :'forn'::uuid, :'compras'::uuid, 'DOCA'),
       (:'conta_b'::uuid, '_t B', 100, current_date, 'pendente', :'empresa'::uuid, :'forn'::uuid, :'compras'::uuid, 'DOCB');

-- A solicitação de aprovação existe SÓ na conta A, e foi PEDIDA por dora (solicitado_por).
INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por, status)
VALUES (:'conta_a'::uuid, :'ana'::uuid, :'dora'::uuid, 'pendente');

-- 1-2. Na conta dele, continua pedinte pelos dois ramos (user_id e solicitado_por).
SELECT is(private.pediu_a_conta(:'conta_a'::uuid, :'dora'::uuid), true,
          'quem pediu a conta A é pedinte da conta A (ramo solicitado_por)');
SELECT is(private.pediu_a_conta(:'conta_a'::uuid, :'ana'::uuid), true,
          'quem recebeu a solicitação é pedinte da conta A (ramo user_id)');

-- 3-4. Na OUTRA conta, ninguém que pediu a conta A aparece como pedinte.
SELECT is(private.pediu_a_conta(:'conta_b'::uuid, :'dora'::uuid), false,
          'o pedido da conta A não marca dora na conta B');
SELECT is(private.pediu_a_conta(:'conta_b'::uuid, :'ana'::uuid), false,
          'a solicitação da conta A não marca ana na conta B');

-- 5. Quem lançou a conta continua pedinte dela (regra antiga preservada).
SELECT is(private.pediu_a_conta(:'conta_b'::uuid, :'compras'::uuid), true, 'quem lançou a conta B continua pedinte dela');

-- 6. dora (não lançou nada) é livre para assinar a conta B, e continua barrada na conta A.
SELECT ok(private.livre_para_assinar(:'dora'::uuid, :'conta_b'::uuid) AND NOT private.livre_para_assinar(:'dora'::uuid, :'conta_a'::uuid),
          'diretora assina a conta onde não pediu e fica barrada na conta onde pediu');

-- 7. Nulo não marca ninguém.
SELECT is(private.pediu_a_conta(:'conta_b'::uuid, NULL), false, 'usuário nulo não é pedinte');

SELECT * FROM finish();
ROLLBACK;
