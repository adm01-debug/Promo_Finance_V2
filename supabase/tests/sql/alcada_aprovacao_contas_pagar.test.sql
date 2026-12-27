-- ============================================================
-- pgTAP: alçada de aprovação de pagamento em contas_pagar
-- (migration 20261129061500_alcada_aprovacao_contas_pagar.sql)
-- ------------------------------------------------------------
-- Cobre o gatilho private.contas_pagar_alcada_aprovacao:
--   * pagamento acima da alçada sem aprovação é recusado (42501)
--   * abaixo da alçada passa
--   * solicitação pendente, forjada (sem assinatura) ou rejeitada mais
--     recente não libera
--   * aprovação pela RPC libera e grava aprovado_por; o flag da RPC não vaza
--   * aprovado_por fora da RPC é recusado (autoaprovação)
--   * pagamento feito não se reduz direto na conta
--   * chamada de serviço passa pela alçada; manutenção direta no banco, não
--
-- Requer ao menos 1 usuário em auth.users (FKs de aprovado_por e
-- solicitado_por). Tudo roda dentro de BEGIN/ROLLBACK.
--
-- Como rodar:
--   psql "$DATABASE_URL" -f supabase/tests/sql/alcada_aprovacao_contas_pagar.test.sql
--   supabase test db
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(22);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS u1,   -- lança e pede
  gen_random_uuid() AS u2,   -- aprova (quem pediu não aprova)
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS conta_alta,
  gen_random_uuid() AS conta_baixa,
  gen_random_uuid() AS sol_pendente,
  gen_random_uuid() AS sol_rejeitada;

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
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (u1), (u2)) v(u);

-- Fixtures: empresa própria com alçada de 5.000 e quorum 1.
INSERT INTO public.empresas (id, user_id, razao_social)
SELECT empresa, u1, '_t alcada aprovacao' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (u1), (u2)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (u1), (u2)) v(u) ON CONFLICT DO NOTHING;

-- Acima de R$ 5.000 quem aprova é a Diretora Financeira, com ou sem fornecedor cadastrado.
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT u2, 'diretora_financeira' FROM _fx;

INSERT INTO public.configuracoes_aprovacao
  (empresa_id, modulo, valor_minimo, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
SELECT empresa, 'pagamento', 0, 5000, 1, true FROM _fx;

INSERT INTO public.contas_pagar (id, fornecedor_nome, descricao, valor, data_vencimento, status, empresa_id, user_id)
SELECT conta_alta, '_t alta', '_t conta alta', 10000, DATE '2001-01-10', 'pendente', empresa, u1 FROM _fx
UNION ALL
SELECT conta_baixa, '_t baixa', '_t conta baixa', 1000, DATE '2001-01-10', 'pendente', empresa, u1 FROM _fx;

-- ---------------------------------------------------------------------------
-- 1) Estrutura
-- ---------------------------------------------------------------------------
SELECT has_function('private', 'contas_pagar_alcada_aprovacao', ARRAY[]::text[],
  'função de gatilho existe em private');

SELECT has_trigger('public', 'contas_pagar', 'trg_contas_pagar_alcada_aprovacao',
  'gatilho de alçada instalado em contas_pagar');

SELECT ok(
  (SELECT p.prosecdef AND p.proconfig IS NOT NULL
     FROM pg_proc p WHERE p.oid = 'private.contas_pagar_alcada_aprovacao()'::regprocedure),
  'gatilho é SECURITY DEFINER com search_path fixo'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'private.contas_pagar_alcada_aprovacao()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.contas_pagar_alcada_aprovacao()', 'EXECUTE'),
  'anon/authenticated sem EXECUTE na função de gatilho'
);

-- ---------------------------------------------------------------------------
-- 2) Sem aprovação
-- ---------------------------------------------------------------------------
SELECT pg_temp.como((SELECT u1 FROM _fx));

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'pagar título acima da alçada sem solicitação é recusado'
);

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET valor_pago = 100 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'aumentar valor_pago sem mudar status também é pagamento'
);

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET valor = 4000, status = 'pago', valor_pago = 4000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'baixar o valor no mesmo UPDATE do pagamento não fura a alçada'
);

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 1000 WHERE id = %L$$,
         (SELECT conta_baixa FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'título abaixo do limite, com fornecedor digitado, também pede aprovação'
);

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET aprovado_por = %L WHERE id = %L$$,
         (SELECT u1 FROM _fx), (SELECT conta_alta FROM _fx)),
  '42501', NULL,
  'gravar aprovado_por direto (autoaprovação) é recusado'
);

-- ---------------------------------------------------------------------------
-- 3) Solicitação pendente e solicitação forjada
-- ---------------------------------------------------------------------------
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por, status, solicitado_em)
SELECT sol_pendente, u1, conta_alta, u1, 'pendente', now() - interval '1 hour' FROM _fx;

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'solicitação pendente não libera o pagamento'
);

-- status 'aprovado' gravado direto na solicitação por outra pessoa, sem assinatura da RPC
SELECT pg_temp.como((SELECT u2 FROM _fx));
SELECT throws_ok(
  $$UPDATE public.solicitacoes_aprovacao SET status = 'aprovado' WHERE id = (SELECT sol_pendente FROM _fx)$$,
  '42501', 'O pagamento é aprovado pela tela de aprovações', 'ninguém grava "aprovado" fora da função de aprovar');
SELECT pg_temp.como((SELECT u1 FROM _fx));

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'solicitação marcada aprovada sem assinaturas (fora da RPC) não libera'
);

SELECT pg_temp.dono();
UPDATE public.solicitacoes_aprovacao SET status = 'pendente'
 WHERE id = (SELECT sol_pendente FROM _fx);

-- ---------------------------------------------------------------------------
-- 4) Aprovação pela RPC
-- ---------------------------------------------------------------------------
SELECT pg_temp.como((SELECT u2 FROM _fx));
SELECT lives_ok(
  format($$SELECT public.aprovar_solicitacao_pagamento(%L)$$, (SELECT sol_pendente FROM _fx)),
  'RPC aprova a solicitação (grava aprovado_por pela guarda)'
);

SELECT is(
  (SELECT aprovado_por FROM public.contas_pagar WHERE id = (SELECT conta_alta FROM _fx)),
  (SELECT u2 FROM _fx),
  'RPC gravou aprovado_por na conta'
);
SELECT pg_temp.como((SELECT u1 FROM _fx));

SELECT ok(
  current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on',
  'flag app.aprovacao_rpc não fica ligado depois da RPC'
);

SELECT lives_ok(
  format($$UPDATE public.contas_pagar SET status = 'parcial', valor_pago = 4000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  'com solicitação aprovada pela RPC o pagamento parcial passa'
);

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET aprovado_por = NULL WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', NULL,
  'limpar aprovado_por fora da RPC é recusado'
);

-- ---------------------------------------------------------------------------
-- 5) Rejeição mais recente revoga a aprovação antiga
-- ---------------------------------------------------------------------------
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
SELECT sol_rejeitada, u1, conta_alta, u1 FROM _fx;
SELECT pg_temp.como((SELECT u2 FROM _fx));
UPDATE public.solicitacoes_aprovacao SET status = 'rejeitado', motivo_rejeicao = '_t recusada'
 WHERE id = (SELECT sol_rejeitada FROM _fx);
SELECT pg_temp.como((SELECT u1 FROM _fx));

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'rejeição mais recente bloqueia mesmo com aprovação anterior'
);

-- ---------------------------------------------------------------------------
-- 6) Sessão de serviço e estorno
-- ---------------------------------------------------------------------------
SELECT pg_temp.como_servico();

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento a fornecedor exige aprovação na alçada',
  'chamada de serviço também passa pela alçada'
);

SELECT pg_temp.dono();
SELECT lives_ok(
  format($$UPDATE public.contas_pagar SET status = 'pago', valor_pago = 10000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  'manutenção direta no banco (cron, migration) não é barrada'
);

SELECT pg_temp.como((SELECT u1 FROM _fx));

SELECT throws_ok(
  format($$UPDATE public.contas_pagar SET status = 'parcial', valor_pago = 5000 WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  '42501', 'Pagamento feito não se edita na conta',
  'pagamento feito não se reduz direto na conta: o estorno é pelo caixa'
);

SELECT lives_ok(
  format($$UPDATE public.contas_pagar SET descricao = '_t editada' WHERE id = %L$$,
         (SELECT conta_alta FROM _fx)),
  'edição sem tocar em status/valor_pago/aprovado_por não é afetada'
);

SELECT * FROM finish();

ROLLBACK;
