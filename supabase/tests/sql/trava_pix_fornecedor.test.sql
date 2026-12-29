-- ============================================================
-- pgTAP: trava do PIX a fornecedor
-- (migration 20261213100000_trava_pix_fornecedor_alcada.sql)
-- ------------------------------------------------------------
-- Cobre public.reservar_pix_fornecedor, o cadastro/validação da chave,
-- a alçada por papel em aprovar_solicitacao_pagamento, o gatilho que
-- impede marcar "pago" sem aprovação e a recusa com motivo.
--
-- Cria usuários de teste em auth.users. Tudo roda dentro de BEGIN/ROLLBACK.
--
-- Como rodar (Postgres descartável, nunca produção):
--   psql "$DATABASE_URL" -f supabase/tests/sql/trava_pix_fornecedor.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(40);
-- Soma só do próprio dia; a janela de sete dias tem teste próprio (soma_por_recebedor).
INSERT INTO public.parametros_pagamento (chave, valor, motivo) VALUES ('soma_dias', 1, '_t');
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS solicitante,
  gen_random_uuid() AS analista,
  gen_random_uuid() AS coordenador,
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS fornecedor,
  gen_random_uuid() AS conta_baixa,   -- R$ 4.000
  gen_random_uuid() AS conta_gemea,   -- outra de R$ 4.000
  gen_random_uuid() AS sol_gemea,
  gen_random_uuid() AS conta_alta,    -- R$ 8.000
  gen_random_uuid() AS conta_enorme,  -- R$ 1.000.000 (sem teto)
  gen_random_uuid() AS sol_baixa,
  gen_random_uuid() AS sol_alta,
  gen_random_uuid() AS sol_enorme;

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
CREATE FUNCTION pg_temp.singu_evento(p_tipo text, p_tipo_chave text, p_chave text, p_bloqueada timestamptz)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); BEGIN
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (v, p_tipo, 'singu', now(),
    jsonb_build_object('singu_fornecedor_id', (SELECT fornecedor FROM _fx), 'singu_chave_pix_id', gen_random_uuid()),
    jsonb_build_object('titular_documento', '11222333000181', 'tipo_chave', p_tipo_chave, 'chave_pix', p_chave,
      'status', CASE WHEN p_bloqueada IS NULL THEN 'validada' ELSE 'bloqueada' END,
      'validada_em', COALESCE(p_bloqueada - interval '2 days', now() - interval '2 days'),
      'video_validacao_ref', 'gravacao/1', 'bloqueada_em', p_bloqueada, 'motivo_bloqueio', 'fraude'));
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.dono() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
$$;
GRANT SELECT ON _fx TO PUBLIC;

INSERT INTO auth.users (id, aud, role, email)
SELECT u, 'authenticated', 'authenticated', u::text || '@teste.invalid'
FROM _fx, LATERAL (VALUES (solicitante), (analista), (coordenador)) v(u);

CREATE FUNCTION pg_temp.reservar(p_conta uuid, p_valor numeric, p_idem text,
                                 p_chave text DEFAULT NULL, p_confirmar boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  v := public.reservar_pix_fornecedor(
    (SELECT solicitante FROM _fx), (SELECT empresa FROM _fx), p_conta, p_valor, p_idem,
    p_chave, 'teste', p_confirmar);
  PERFORM pg_temp.dono();
  RETURN v;
END $$;

INSERT INTO public.empresas (id, user_id, razao_social)
SELECT empresa, solicitante, '_t trava pix' FROM _fx;

INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true
FROM _fx, LATERAL (VALUES (solicitante), (analista), (coordenador)) v(u);

INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true
FROM _fx, LATERAL (VALUES (solicitante), (analista), (coordenador)) v(u);

INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx
UNION ALL SELECT coordenador, 'diretora_financeira' FROM _fx;

INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT fornecedor, '_t Fornecedor Teste', '11.222.333/0001-81', empresa FROM _fx;

-- Vencimentos diferentes: no mesmo dia a alçada somaria todas (DD-43).
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id)
SELECT conta_baixa, '_t baixa', 4000, DATE '2001-01-10', 'pendente', empresa, fornecedor, solicitante FROM _fx
UNION ALL
SELECT conta_gemea, '_t gemea', 4000, DATE '2001-01-13', 'pendente', empresa, fornecedor, solicitante FROM _fx
UNION ALL
SELECT conta_alta, '_t alta', 8000, DATE '2001-01-11', 'pendente', empresa, fornecedor, solicitante FROM _fx
UNION ALL
SELECT conta_enorme, '_t enorme', 1000000, DATE '2001-01-12', 'pendente', empresa, fornecedor, solicitante FROM _fx;

-- 1. Sem chave cadastrada ---------------------------------------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k1') ->> 'codigo',
          'chave_nao_cadastrada', 'chave não cadastrada: recusa');

-- 2. Cadastro: titular precisa ser o CNPJ do fornecedor ----------------------
SELECT pg_temp.como((SELECT solicitante FROM _fx));
SELECT throws_ok(
  $$ SELECT public.cadastrar_chave_pix_fornecedor((SELECT fornecedor FROM _fx), 'pix@fornecedor.com', 'EMAIL', '99.999.999/0001-99') $$,
  '22023', 'titular_diferente_do_fornecedor', 'cadastro com titular diferente do CNPJ é recusado');

CREATE TEMP TABLE _chave AS
SELECT public.cadastrar_chave_pix_fornecedor((SELECT fornecedor FROM _fx), 'pix@fornecedor.com', 'EMAIL', '11222333000181') AS id;

SELECT is((SELECT status FROM public.fornecedor_chaves_pix WHERE id = (SELECT id FROM _chave)),
          'pendente', 'chave nova nasce pendente');

-- 3. Chave pendente (sem videochamada) --------------------------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k2') ->> 'codigo',
          'chave_aguardando_validacao', 'chave sem validação: recusa');

-- 4. Validação: exige papel e a referência da gravação ----------------------
SELECT pg_temp.como((SELECT solicitante FROM _fx));
SELECT throws_ok(
  $$ SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _chave), 'https://meet.google.com/gravacao-1') $$,
  '42501', 'sem_papel_para_validar', 'quem não tem papel de alçada não valida a chave');

SELECT pg_temp.como((SELECT analista FROM _fx));
SELECT throws_ok(
  $$ SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _chave), '  ') $$,
  '22023', 'video_validacao_obrigatorio', 'validação sem gravação é recusada');

SELECT lives_ok(
  $$ SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _chave), 'https://meet.google.com/gravacao-1') $$,
  'analista valida a chave com a referência da gravação');

SELECT ok((SELECT validada_por = (SELECT analista FROM _fx) AND validada_em IS NOT NULL
                  AND video_validacao_ref = 'https://meet.google.com/gravacao-1'
             FROM public.fornecedor_chaves_pix WHERE id = (SELECT id FROM _chave)),
          'validação registra quem, quando e a gravação');

-- 5. Chave validada, mas cadastrada há menos de 24 h -------------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k3') ->> 'codigo',
          'chave_em_espera', 'chave validada dentro das 24 h: recusa');

SELECT pg_temp.dono();
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours'
 WHERE id = (SELECT id FROM _chave);

-- 6. Chave informada diferente da cadastrada --------------------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k4', 'outra@conta.com') ->> 'codigo',
          'chave_diferente_do_cadastro', 'chave digitada diferente da cadastrada: recusa');

-- 7. Titular diferente do CNPJ do fornecedor --------------------------------
UPDATE public.fornecedores SET cnpj = '44.555.666/0001-77' WHERE id = (SELECT fornecedor FROM _fx);
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k5') ->> 'codigo',
          'titular_diferente', 'titular da chave diferente do CNPJ do fornecedor: recusa');
UPDATE public.fornecedores SET cnpj = '11.222.333/0001-81' WHERE id = (SELECT fornecedor FROM _fx);

-- 8. Até R$ 5.000 sem aprovação do analista ----------------------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k6', 'PIX@Fornecedor.com ') ->> 'codigo',
          'sem_aprovacao_na_alcada', 'até 5.000 sem aprovação: recusa');

SELECT pg_temp.como((SELECT solicitante FROM _fx));
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
SELECT sol_baixa, solicitante, conta_baixa, solicitante FROM _fx;

-- Sem aprovação, a conta de fornecedor não vira "pago".
SELECT throws_ok(
  $$ UPDATE public.contas_pagar SET status = 'pago', valor_pago = 4000 WHERE id = (SELECT conta_baixa FROM _fx) $$,
  '42501', 'Pagamento a fornecedor exige aprovação na alçada', 'marcar pago sem aprovação é recusado');

SELECT pg_temp.como((SELECT analista FROM _fx));
SELECT is(public.aprovar_solicitacao_pagamento((SELECT sol_baixa FROM _fx)) ->> 'status',
          'aprovado', 'analista aprova pagamento de até 5.000');

-- 9. Até R$ 5.000 aprovado pelo analista: paga, com a chave do cadastro ------
CREATE TEMP TABLE _r AS SELECT pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k7', 'PIX@Fornecedor.com ') AS r;
SELECT is((SELECT r ->> 'liberado' FROM _r), 'true', 'até 5.000 aprovado pelo analista: libera');
SELECT is((SELECT r -> 'reserva' ->> 'chave_pix' FROM _r), 'pix@fornecedor.com',
          'reserva usa a chave cadastrada');
SELECT is((SELECT (r -> 'reserva' ->> 'conta_pagar_id')::uuid FROM _r), (SELECT conta_baixa FROM _fx),
          'reserva ligada à conta a pagar');

-- 10. Mesma idempotência: devolve a reserva, sem novo PIX ---------------------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k7') ->> 'nova',
          'false', 'mesma chave de idempotência não gera nova reserva');

-- 11. Um PIX por saldo; igual para outra conta no dia pede confirmação ---------
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k8', NULL, true) ->> 'codigo',
          'valor_invalido', 'conta com o saldo todo já enviado não recebe outro PIX, nem confirmando');
SELECT pg_temp.como((SELECT solicitante FROM _fx));
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
SELECT sol_gemea, solicitante, conta_gemea, solicitante FROM _fx;
SELECT pg_temp.como((SELECT coordenador FROM _fx));
SELECT public.aprovar_solicitacao_pagamento((SELECT sol_gemea FROM _fx));
SELECT pg_temp.dono();
SELECT is(pg_temp.reservar((SELECT conta_gemea FROM _fx), 4000, 'k8') ->> 'codigo',
          'possivel_duplicidade', 'mesma chave + valor + fornecedor no dia: pede confirmação');
SELECT is(pg_temp.reservar((SELECT conta_gemea FROM _fx), 4000, 'k9', NULL, true) ->> 'liberado',
          'true', 'com confirmação explícita: libera');
SELECT is((SELECT metadata ->> 'duplicidade_confirmada' FROM public.asaas_transfers
            WHERE idempotency_key = 'k9'), 'true', 'confirmação de duplicidade fica registrada');
-- Tentativa que falhou no provedor não conta como duplicado.
UPDATE public.asaas_transfers SET status = 'FAILED' WHERE idempotency_key IN ('k7', 'k9');
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'k10') ->> 'liberado',
          'true', 'PIX anterior que falhou não bloqueia');

-- Parte paga à mão e parte por PIX: o que está a caminho soma com o que já foi pago.
UPDATE public.asaas_transfers SET status = 'FAILED' WHERE idempotency_key = 'k10';
UPDATE public.contas_pagar SET valor_pago = 1500, status = 'parcial' WHERE id = (SELECT conta_baixa FROM _fx);
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 1500, 'm1', NULL, true) ->> 'liberado', 'true', 'R$ 1.500 à mão e R$ 1.500 por PIX, de R$ 4.000');
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 1500, 'm2', NULL, true) ->> 'codigo', 'valor_invalido', 'outro PIX de R$ 1.500 passaria do valor da conta');
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 1000, 'm3', NULL, true) ->> 'liberado', 'true', 'o que falta, R$ 1.000, sai');

-- 12. Acima de R$ 5.000: analista não aprova --------------------------------
SELECT pg_temp.como((SELECT solicitante FROM _fx));
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
SELECT sol_alta, solicitante, conta_alta, solicitante FROM _fx;

SELECT pg_temp.como((SELECT analista FROM _fx));
SELECT throws_ok(
  $$ SELECT public.aprovar_solicitacao_pagamento((SELECT sol_alta FROM _fx)) $$,
  '42501', 'alcada_insuficiente', 'analista não aprova pagamento acima de 5.000');

-- Aprovação forjada só pelo analista (fora da RPC) também não libera.
SELECT throws_ok(
  $$ UPDATE public.solicitacoes_aprovacao SET status = 'aprovado', aprovado_por = (SELECT analista FROM _fx)
      WHERE id = (SELECT sol_alta FROM _fx) $$,
  '42501', 'O pagamento é aprovado pela tela de aprovações', 'aprovação não se grava fora da função');
INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
SELECT sol_alta, analista FROM _fx;
SELECT is(pg_temp.reservar((SELECT conta_alta FROM _fx), 8000, 'k11') ->> 'codigo',
          'sem_aprovacao_na_alcada', 'acima de 5.000 aprovado só pelo analista: recusa');

-- 13. Acima de R$ 5.000 aprovado pelo coordenador: paga ---------------------
DELETE FROM public.aprovacao_assinaturas WHERE solicitacao_id = (SELECT sol_alta FROM _fx);
SELECT pg_temp.como((SELECT coordenador FROM _fx));
SELECT is(public.aprovar_solicitacao_pagamento((SELECT sol_alta FROM _fx)) ->> 'status',
          'aprovado', 'coordenador aprova acima de 5.000');
SELECT is(pg_temp.reservar((SELECT conta_alta FROM _fx), 8000, 'k12') ->> 'liberado',
          'true', 'acima de 5.000 aprovado pelo coordenador: libera');
SELECT lives_ok(
  $$ UPDATE public.contas_pagar SET status = 'pago', valor_pago = 8000 WHERE id = (SELECT conta_alta FROM _fx) $$,
  'com aprovação na alçada a conta pode ser marcada paga');

-- 14. Sem teto de valor ------------------------------------------------------
SELECT pg_temp.como((SELECT solicitante FROM _fx));
INSERT INTO public.solicitacoes_aprovacao (id, user_id, conta_pagar_id, solicitado_por)
SELECT sol_enorme, solicitante, conta_enorme, solicitante FROM _fx;
SELECT pg_temp.como((SELECT coordenador FROM _fx));
SELECT public.aprovar_solicitacao_pagamento((SELECT sol_enorme FROM _fx));
SELECT is(pg_temp.reservar((SELECT conta_enorme FROM _fx), 1000000, 'k13') ->> 'liberado',
          'true', 'sem teto: R$ 1.000.000 aprovado pelo coordenador libera');

-- 15. Troca de chave volta a bloquear ---------------------------------------
SELECT pg_temp.como((SELECT solicitante FROM _fx));
SELECT public.cadastrar_chave_pix_fornecedor((SELECT fornecedor FROM _fx), '11222333000181', 'CNPJ', '11222333000181');
SELECT is((SELECT status FROM public.fornecedor_chaves_pix WHERE id = (SELECT id FROM _chave)),
          'revogada', 'troca de chave revoga a anterior');
SELECT pg_temp.dono();
UPDATE public.asaas_transfers SET status = 'FAILED' WHERE idempotency_key = 'k13';
SELECT is(pg_temp.reservar((SELECT conta_enorme FROM _fx), 1, 'k14') ->> 'codigo',
          'chave_aguardando_validacao', 'chave trocada volta a ficar bloqueada');

-- 16. Recusa exige motivo ----------------------------------------------------
SELECT throws_ok(
  $$ UPDATE public.solicitacoes_aprovacao SET status = 'rejeitado', motivo_rejeicao = ' '
      WHERE id = (SELECT sol_enorme FROM _fx) $$,
  '23514', NULL, 'recusa sem motivo é bloqueada');

-- 18. Bloqueio do Singu revoga a chave e o PIX passa a recusar (E266) --------
SELECT pg_temp.dono();
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id, singu_empresa_id)
SELECT fornecedor, '_t Fornecedor Teste', '11.222.333/0001-81', empresa, fornecedor FROM _fx
ON CONFLICT (id) DO UPDATE SET singu_empresa_id = EXCLUDED.singu_empresa_id;
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours', validada_em = now() - interval '25 hours'
 WHERE id = (SELECT id FROM _chave);
SELECT is(pg_temp.reservar((SELECT conta_baixa FROM _fx), 4000, 'n1') ->> 'codigo' IN
            ('sem_aprovacao_na_alcada', 'valor_invalido'), true,
          'chave validada e antiga: o PIX não barra por chave (o motivo é outro)');
UPDATE public.fornecedores SET singu_empresa_id = NULL WHERE id = (SELECT fornecedor FROM _fx);

-- Chave digitada aqui depois de o Singu já ter bloqueado o mesmo CNPJ.
SELECT pg_temp.como((SELECT solicitante FROM _fx));
SELECT public.cadastrar_chave_pix_fornecedor((SELECT fornecedor FROM _fx), '11222333000181', 'CNPJ', '11222333000181');
SELECT pg_temp.como((SELECT analista FROM _fx));
SELECT public.validar_chave_pix_fornecedor(c.id, 'https://meet.google.com/gravacao-2')
  FROM public.fornecedor_chaves_pix c WHERE c.fornecedor_id = (SELECT fornecedor FROM _fx) AND c.status = 'pendente';
SELECT pg_temp.dono();
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours', validada_em = now() - interval '25 hours'
 WHERE fornecedor_id = (SELECT fornecedor FROM _fx);

-- A validação que chega depois do bloqueio não desfaz o bloqueio.
SELECT is(private.singu_chave_pix(pg_temp.singu_evento('fornecedor.chave_pix.validada', 'CNPJ', '11222333000181', NULL)) IS NOT NULL,
          true, 'validação tardia do Singu é processada');
-- O Singu bloqueia agora a mesma chave que está validada aqui.
SELECT is(private.singu_chave_pix(pg_temp.singu_evento('fornecedor.chave_pix.bloqueada', 'CNPJ', '11222333000181', now() + interval '1 minute')) IS NOT NULL,
          true, 'bloqueio do Singu é processado');
SELECT is((SELECT count(*)::int FROM public.fornecedor_chaves_pix WHERE fornecedor_id = (SELECT fornecedor FROM _fx)
            AND chave_pix <> 'pix@fornecedor.com' AND status = 'validada'), 0,
          'nenhuma chave do fornecedor sobrevive válida ao bloqueio do Singu');
SELECT diag((SELECT string_agg(chave_pix || '=' || status || '@' || coalesce(singu_chave_pix_id::text,'-'), ' | ') FROM public.fornecedor_chaves_pix WHERE fornecedor_id = (SELECT fornecedor FROM _fx)));
SELECT diag((SELECT string_agg(chave_pix || '=' || coalesce(bloqueada_em::text,'-') || '/' || coalesce(validada_em::text,'-'), ' | ') FROM private.singu_chaves_pix WHERE singu_empresa_id = (SELECT fornecedor FROM _fx)));
SELECT is(pg_temp.reservar((SELECT conta_gemea FROM _fx), 100, 'n2') ::text, 'x', 'DIAG');

-- 17. Só a edge (service_role) executa a reserva ----------------------------
SELECT ok(NOT has_function_privilege('authenticated',
            'public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)', 'EXECUTE')
          AND NOT has_function_privilege('anon',
            'public.reservar_pix_fornecedor(uuid, uuid, uuid, numeric, text, text, text, boolean)', 'EXECUTE'),
          'reservar_pix_fornecedor não é executável por anon/authenticated');

SELECT * FROM finish();

ROLLBACK;
