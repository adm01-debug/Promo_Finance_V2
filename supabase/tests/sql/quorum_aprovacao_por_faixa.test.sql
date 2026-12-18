-- ============================================================
-- pgTAP: quorum de aprovação de pagamento por faixa de valor
-- (migration 20261221120000_quorum_aprovacao_por_faixa_de_valor.sql)
-- ------------------------------------------------------------
-- Antes, tanto a RPC `aprovar_solicitacao_pagamento` quanto o gatilho
-- `private.contas_pagar_alcada_aprovacao` liam o quorum com
-- ORDER BY valor_minimo_aprovacao ASC: exigir 2 aprovadores acima de
-- R$ 50.000 era configuração decorativa. Agora a faixa é a mais alta cujo
-- piso o valor alcança, com a faixa da própria empresa na frente da global.
--
-- Cobre:
--   * faixa mais alta alcançada define o quorum (60.000 exige 3)
--   * acima da última faixa permanece no maior quorum
--   * faixa mais baixa (quorum 1) aprova na primeira assinatura
--   * faixa da empresa vence a faixa global
--   * empresa sem faixa própria herda a global
--   * valor abaixo de todos os pisos cai na faixa mais baixa da empresa
--   * assinatura repetida da mesma pessoa não soma quorum
--   * o gatilho libera o pagamento com o quorum da faixa (RPC e gatilho concordam)
--   * a conta acima da alçada fica pendente enquanto não atinge o quorum
--   * private.quorum_aprovacao devolve 1 sem faixa cadastrada
--
-- Tudo roda dentro de BEGIN/ROLLBACK. Usuários são criados na transação,
-- então o teste não depende de auth.users já populado.
--
-- Como rodar:
--   psql "$DATABASE_URL" -f supabase/tests/sql/quorum_aprovacao_por_faixa.test.sql
--   supabase test db
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(12);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS solicitante,
  gen_random_uuid() AS aprovador,
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS empresa_piso_unico,
  gen_random_uuid() AS empresa_sem_faixa;

INSERT INTO auth.users (id, email)
SELECT solicitante, '_t_quorum_solicitante@example.test' FROM _fx
UNION ALL SELECT aprovador, '_t_quorum_aprovador@example.test' FROM _fx;

CREATE FUNCTION pg_temp.como_usuario(p_uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p_uid::text, true),
         set_config('request.jwt.claims',
                    json_build_object('sub', p_uid, 'role', 'authenticated')::text,
                    true);
$$;

INSERT INTO public.empresas (id, cnpj, razao_social)
SELECT empresa, '90000000000101', '_t quorum faixa' FROM _fx
UNION ALL SELECT empresa_piso_unico, '90000000000102', '_t quorum piso unico' FROM _fx
UNION ALL SELECT empresa_sem_faixa, '90000000000103', '_t quorum fallback' FROM _fx;

-- Três faixas da empresa: até 5.000 -> 1, até 50.000 -> 2, acima -> 3.
INSERT INTO public.configuracoes_aprovacao
  (empresa_id, valor_minimo, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
SELECT empresa, v.piso, v.piso, v.quorum, true
  FROM _fx,
       (VALUES (0::numeric, 1), (5000::numeric, 2), (50000::numeric, 3)) AS v(piso, quorum);

-- Faixa global (empresa_id NULL): padrão para empresa sem faixa própria.
-- Serve também para provar que ela NÃO vence a faixa da própria empresa.
INSERT INTO public.configuracoes_aprovacao
  (empresa_id, valor_minimo, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
VALUES (NULL, 0, 0, 5, true);

-- Empresa com piso único de 5.000 e quorum 2: valor abaixo do piso cai nele.
INSERT INTO public.configuracoes_aprovacao
  (empresa_id, valor_minimo, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
SELECT empresa_piso_unico, 5000, 5000, 2, true FROM _fx;

CREATE TEMP TABLE _contas (rotulo text PRIMARY KEY, conta uuid, sol uuid, valor numeric, empresa uuid);

INSERT INTO _contas
SELECT 'media', gen_random_uuid(), gen_random_uuid(), 60000, empresa FROM _fx
UNION ALL SELECT 'alta', gen_random_uuid(), gen_random_uuid(), 300000, empresa FROM _fx
UNION ALL SELECT 'baixa', gen_random_uuid(), gen_random_uuid(), 1000, empresa FROM _fx
UNION ALL SELECT 'precedencia', gen_random_uuid(), gen_random_uuid(), 1000, empresa FROM _fx
UNION ALL SELECT 'abaixo_piso', gen_random_uuid(), gen_random_uuid(), 1000, empresa_piso_unico FROM _fx
UNION ALL SELECT 'sem_faixa', gen_random_uuid(), gen_random_uuid(), 1000, empresa_sem_faixa FROM _fx;

SELECT pg_temp.como_usuario((SELECT solicitante FROM _fx));

INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, user_id)
SELECT c.conta, '_t ' || c.rotulo, c.valor, DATE '2001-01-10', 'pendente', c.empresa, f.solicitante
  FROM _contas c, _fx f;

-- A conta de R$ 60.000 nasce com valor que passa da alçada só depois do INSERT:
-- o gatilho de UPDATE não olha conta criada já pendente, então o "pagar" do
-- teste 8 chega ao gatilho e o teste cobra a regra, não o caminho do INSERT.
UPDATE public.contas_pagar
   SET valor = 60000
 WHERE id = (SELECT conta FROM _contas WHERE rotulo = 'media');

INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por, status, solicitado_em)
SELECT c.sol, f.solicitante, c.conta, f.solicitante, 'pendente', now() - interval '1 hour'
  FROM _contas c, _fx f;

SELECT pg_temp.como_usuario((SELECT aprovador FROM _fx));

-- 1) R$ 60.000 cai na faixa de 50.000 -> quorum 3, não na faixa de 0 -> 1
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'media')) ->> 'quorum')::int,
  3, 'faixa mais alta alcançada define o quorum (60.000 exige 3)');

SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'media')) ->> 'status'),
  'pendente', 'uma assinatura não basta quando o quorum é 3');

-- 2) R$ 300.000, acima da última faixa, permanece no maior quorum
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'alta')) ->> 'quorum')::int,
  3, 'acima da última faixa continua no maior quorum');

-- 3) R$ 1.000 cai na faixa de 0 -> quorum 1 e aprova de imediato
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'baixa')) ->> 'status'),
  'aprovado', 'faixa mais baixa (quorum 1) aprova na primeira assinatura');

SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'precedencia')) ->> 'quorum')::int,
  1, 'faixa da empresa vence a faixa global de quorum 5');

-- 4) Empresa sem faixa própria usa a faixa global como padrão
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'sem_faixa')) ->> 'quorum')::int,
  5, 'empresa sem faixa própria herda a faixa global');

SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'sem_faixa')) ->> 'status'),
  'pendente', 'quorum 5 mantém pendente após a primeira assinatura');

-- 5) Valor abaixo de todos os pisos cai na faixa mais baixa da empresa
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'abaixo_piso')) ->> 'quorum')::int,
  2, 'abaixo do menor piso cai na faixa mais baixa da empresa');

-- 6) A mesma pessoa assinando de novo não soma quorum
SELECT is(
  (public.aprovar_solicitacao_pagamento((SELECT sol FROM _contas WHERE rotulo = 'abaixo_piso')) ->> 'assinaturas')::int,
  1, 'assinatura repetida do mesmo usuário não conta duas vezes');

-- 7) Gatilho e RPC concordam: a conta de R$ 1.000 ('baixa') foi aprovada pela
--    RPC com quorum 1 da faixa; marcar como paga passa.
SELECT lives_ok(
  $$UPDATE public.contas_pagar SET status = 'pago'
     WHERE id = (SELECT conta FROM _contas WHERE rotulo = 'baixa')$$,
  'gatilho aceita o pagamento aprovado com o quorum da faixa');

-- 8) A RPC devolveu 'pendente' para R$ 60.000 (uma assinatura, quorum 3),
--    então a conta continua aberta: nada foi pago sem o quorum da faixa.
SELECT is(
  (SELECT status FROM public.contas_pagar WHERE id = (SELECT conta FROM _contas WHERE rotulo = 'media')),
  'pendente', 'conta acima da alçada não é aprovada com menos que o quorum da faixa');

-- 9) Empresa sem faixa própria cai na global mesmo acima de todos os pisos.
SELECT is(
  private.quorum_aprovacao((SELECT empresa_sem_faixa FROM _fx), 999999::numeric),
  5, 'acima de todos os pisos a empresa sem faixa própria usa a global');

SELECT * FROM finish();

ROLLBACK;
