-- ============================================================
-- pgTAP: ida e volta do pagamento com o Promo Supply (E273), com a alçada
--   pagamento.solicitado -> contas a pagar -> aprovação por faixa -> PIX
--   reservado -> transferência confirmada -> pagamento.efetuado na saída
-- O PIX aqui é simulado: a linha de asaas_transfers vira DONE por UPDATE.
--   psql "$DATABASE_URL" -f supabase/tests/sql/ida_e_volta_supply.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(27);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

-- Ids proprios de cada rodada: _t_chaves so cresce, entao nenhum id de outra execucao se repete.
CREATE TABLE IF NOT EXISTS public._t_chaves (n bigint PRIMARY KEY);
INSERT INTO public._t_chaves (n) VALUES (0) ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION pg_temp.nova() RETURNS uuid LANGUAGE sql AS $$
  WITH u AS (UPDATE public._t_chaves SET n = n + 1 RETURNING n)
  SELECT md5(clock_timestamp()::text || random()::text || n::text)::uuid FROM u;
$$;

CREATE TEMP TABLE _fx AS
SELECT pg_temp.nova() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa, gen_random_uuid() AS empresa2,
       gen_random_uuid() AS oc_outra, gen_random_uuid() AS ev_outra,
       gen_random_uuid() AS oc, gen_random_uuid() AS oc_pequena,
       gen_random_uuid() AS ev, gen_random_uuid() AS ev_rep, gen_random_uuid() AS ev_triagem, gen_random_uuid() AS ev_pequena,
       gen_random_uuid() AS pag1, gen_random_uuid() AS pag2, gen_random_uuid() AS pag3;

-- Cada passo roda com o papel que a API usa, com a RLS e as permissões valendo:
-- como(pessoa) = `authenticated`; como_servico() = `service_role`. dono() volta ao
-- superusuário, só para montar e conferir o cenário.
CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true),
         set_config('request.jwt.claim.sub', p::text, true),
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
SELECT empresa, lanca, '_t pagadora', '11.444.777/0001-61' FROM _fx
UNION ALL SELECT empresa2, lanca, '_t outra pagadora', '11222333000181' FROM _fx
WHERE NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = _fx.empresa);
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u)
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u)
ON CONFLICT DO NOTHING;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx
ON CONFLICT DO NOTHING;

-- Envelope de registrar_pedido_pagamento (Supply): CNPJ só com dígitos.
CREATE FUNCTION pg_temp.pedido(p_oc uuid, p_numero text, p_total numeric, p_parcelas jsonb, p_cnpj_pagadora text DEFAULT '11444777000161') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'fornecedor_id', pg_temp.nova(),
                                     'cnpj', '33000167000101', 'razao_social', '_t Fabricante'),
    'empresa_pagadora', jsonb_build_object('tenant_id', pg_temp.nova(), 'cnpj', p_cnpj_pagadora, 'razao_social', '_t pagadora'),
    'prioridade', 'diaria', 'forma_pagamento', 'pix', 'solicitante_id', pg_temp.nova(), 'parcelas', p_parcelas)
$$;
CREATE FUNCTION pg_temp.receber(p_ev uuid, p_tipo text, p_oc uuid, p_dados jsonb) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v boolean;
BEGIN
  PERFORM pg_temp.como_servico();
  v := public.eventos_receber(p_ev, p_tipo, 'supply', now(), jsonb_build_object('supply_pedido_compra_id', p_oc), p_dados);
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.conta(p_oc uuid, p_n int) RETURNS uuid LANGUAGE sql AS $$
  SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = p_oc AND parcela = p_n
$$;
CREATE FUNCTION pg_temp.aprovar(p_conta uuid, p_quem uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_sol uuid; v text;
BEGIN
  SELECT id INTO v_sol FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = p_conta AND status = 'pendente';
  IF v_sol IS NULL THEN
    PERFORM pg_temp.como((SELECT lanca FROM _fx));
    INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por, status, solicitado_em)
    SELECT lanca, p_conta, lanca, 'pendente', clock_timestamp() FROM _fx RETURNING id INTO v_sol;
  END IF;
  PERFORM pg_temp.como(p_quem);
  v := public.aprovar_solicitacao_pagamento(v_sol) ->> 'status';
  PERFORM pg_temp.dono();
  RETURN v;
EXCEPTION WHEN insufficient_privilege THEN RETURN SQLERRM;
END $$;
CREATE FUNCTION pg_temp.reservar(p_conta uuid, p_valor numeric, p_idem text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  SELECT public.reservar_pix_fornecedor(lanca, empresa, p_conta, p_valor, p_idem, NULL, '_t', false) INTO v FROM _fx;
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar(p_conta uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_t uuid; v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  UPDATE public.asaas_transfers SET status = 'DONE', asaas_id = '_t_' || p_conta WHERE conta_pagar_id = p_conta RETURNING id INTO v_t;
  v := public.registrar_comprovante_pagamento_pix(v_t, '_t/' || v_t || '.pdf', 'application/pdf', 1234, repeat('a', 64),
    'https://exemplo.supabase.co/storage/v1/object/sign/comprovantes-financeiro/_t.pdf?token=t', now() + interval '7 days');
  PERFORM pg_temp.dono();
  RETURN v;
END $$;

-- 1. Ida: ordem fabricada de R$ 8.000 em duas parcelas ----------------------------------
SELECT ok(pg_temp.receber(ev, 'pagamento.solicitado', oc, pg_temp.pedido(oc, '_t-OC-1', 8000, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc || ':1', 'pagamento_id', pag1, 'percentual', 50, 'valor', 4000, 'gatilho', 'entrada', 'vencimento', DATE '2031-01-10'),
  jsonb_build_object('parcela', 2, 'idempotency_key', oc || ':2', 'pagamento_id', pag2, 'percentual', 50, 'valor', 4000, 'gatilho', 'triagem_aprovada', 'vencimento', DATE '2031-02-10')))),
  'pedido de pagamento do Supply recebido') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc), 2,
          'uma conta a pagar por parcela');
SELECT is((SELECT array_agg(DISTINCT c.empresa_id) FROM public.contas_pagar c, _fx WHERE c.id IN (pg_temp.conta(oc, 1), pg_temp.conta(oc, 2))),
          (SELECT ARRAY[empresa] FROM _fx), 'na empresa pagadora do CNPJ informado');
SELECT ok(NOT pg_temp.receber(ev, 'pagamento.solicitado', oc, '{}'::jsonb), 'mesmo evento de novo é ignorado') FROM _fx;
SELECT ok(pg_temp.receber(ev_rep, 'pagamento.solicitado', oc, pg_temp.pedido(oc, '_t-OC-1', 8000, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc || ':1', 'valor', 4000, 'gatilho', 'entrada'),
  jsonb_build_object('parcela', 2, 'idempotency_key', oc || ':2', 'valor', 4000, 'gatilho', 'triagem_aprovada')))),
  'pedido repetido com outro evento é aceito') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.metadata ->> 'supply_pedido_compra_id' = oc::text), 2,
          'e não duplica conta');

-- 2. Alçada pelo total da ordem ------------------------------------------------------------
SELECT is(pg_temp.aprovar(pg_temp.conta(oc, 1), analista), 'alcada_insuficiente',
          'parcela de R$ 4.000 de ordem de R$ 8.000: analista não aprova') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc, 1), 4000, '_t1') ->> 'liberado', 'false', 'sem aprovação e sem chave não há PIX') FROM _fx;
SELECT is(pg_temp.aprovar(pg_temp.conta(oc, 1), diretora), 'aprovado', 'diretora aprova') FROM _fx;

-- 3. Chave PIX cadastrada, validada por vídeo e com mais de 24 h ------------------------------
CREATE TEMP TABLE _k (fornecedor uuid, id uuid);
GRANT ALL ON _k TO PUBLIC;
INSERT INTO _k SELECT c.fornecedor_id FROM public.contas_pagar c, _fx WHERE c.id = pg_temp.conta(oc, 1);
SELECT pg_temp.como(lanca) FROM _fx;
UPDATE _k SET id = public.cadastrar_chave_pix_fornecedor(fornecedor, 'pix@fabricante.invalid', 'EMAIL', '33000167000101');
SELECT pg_temp.como(analista) FROM _fx;
SELECT lives_ok($$SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _k), 'gravacao-de-teste')$$, 'chave validada com a gravação');
SELECT pg_temp.dono();
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours' WHERE id = (SELECT id FROM _k);

SELECT is(pg_temp.reservar(pg_temp.conta(oc, 1), 4000, '_t1') ->> 'liberado', 'true', 'aprovada na alçada: PIX reservado') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc, 2), 4000, '_t2') ->> 'codigo', 'parcela_aguardando_gatilho',
          'saldo do fabricado espera a triagem') FROM _fx;

-- 4. Volta: transferência confirmada publica pagamento.efetuado ---------------------------------
-- O pagamento_id do Supply viaja no envelope da parcela: sem ele o aviso sai sem o numero do pagamento.
SELECT is((SELECT supply_pagamento_id FROM public.pagamento_solicitado_parcelas q, _fx
            WHERE q.supply_pedido_compra_id = oc AND q.parcela = 1), (SELECT pag1 FROM _fx),
          'a parcela guarda o pagamento do Supply que veio no pedido');
CREATE TEMP TABLE _volta AS SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) AS r FROM _fx;
SELECT is((SELECT o.ids ->> 'supply_pagamento_id' FROM public.outbox o, _fx
            WHERE o.chave_unica = 'pagamento.efetuado:' || oc || ':1'), (SELECT pag1::text FROM _fx),
          'e o aviso leva o pagamento do Supply da parcela');

SELECT is((SELECT r ->> 'emitido' FROM _volta), 'true', 'pagamento confirmado publica pagamento.efetuado');
SELECT is((SELECT ids ->> 'supply_pedido_compra_id' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM _volta)),
          (SELECT oc::text FROM _fx), 'com o mesmo identificador da ordem de compra');
SELECT is((SELECT dados ->> 'idempotency_key' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM _volta)),
          (SELECT 'pagamento.efetuado:' || oc || ':1' FROM _fx), 'com a chave da parcela que o Supply enviou');
SELECT is((SELECT dados ->> 'supply_pagamento_id' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM _volta)),
          (SELECT pag1::text FROM _fx), 'e com o pagamento do Supply');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc::text), 1,
          'um aviso por parcela');
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) ->> 'motivo' FROM _fx), 'ja_emitido', 'confirmar de novo não repete o aviso');

-- 5. Triagem aprovada libera o saldo ---------------------------------------------------------------
SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada', oc, jsonb_build_object('compra', jsonb_build_object('id', oc), 'liberacao', 'total', 'quantidade_aprovada', 100)), 'triagem aprovada recebida') FROM _fx;
SELECT is((SELECT liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc AND parcela = 2),
          'liberada', 'saldo liberado');

-- 6. Faixa do analista, do começo ao fim -------------------------------------------------------------
SELECT pg_temp.receber(ev_pequena, 'pagamento.solicitado', oc_pequena, pg_temp.pedido(oc_pequena, '_t-OC-2', 900, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_pequena || ':1', 'pagamento_id', pag3, 'percentual', 100, 'valor', 900, 'gatilho', 'entrada', 'vencimento', DATE '2031-03-10')))) FROM _fx;
-- O PIX da ordem anterior saiu hoje para o mesmo fornecedor: por isso 4.000 + 900.
SELECT is(private.valor_para_alcada(pg_temp.conta(oc_pequena, 1), 900), 4900::numeric, 'soma o que já saiu hoje para o fornecedor') FROM _fx;
SELECT is(pg_temp.aprovar(pg_temp.conta(oc_pequena, 1), analista), 'aprovado', 'R$ 4.900 no dia: analista aprova') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc_pequena, 1), 900, '_t3') ->> 'liberado', 'true', 'PIX reservado') FROM _fx;
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc_pequena, 1)) ->> 'emitido' FROM _fx), 'true', 'e o Supply é avisado');

-- 7. Mesmo fornecedor pago por outra empresa do grupo ------------------------------------------------------
SELECT pg_temp.receber(ev_outra, 'pagamento.solicitado', oc_outra, pg_temp.pedido(oc_outra, '_t-OC-3', 100, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_outra || ':1', 'percentual', 100, 'valor', 100, 'gatilho', 'entrada', 'vencimento', DATE '2031-04-10')),
  '11222333000181')) FROM _fx;
SELECT is((SELECT erro FROM public.evento_inbox_erros e, _fx WHERE e.evento_id = ev_outra), NULL, 'segundo pagador não é recusado por fornecedor repetido');
SELECT is((SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = (SELECT pg_temp.conta(oc_outra, 1) FROM _fx)), (SELECT empresa2 FROM _fx),
          'e a conta nasce na empresa certa');

SELECT * FROM finish();
ROLLBACK;

BEGIN;
-- O que saiu ONTEM não se soma ao que vence hoje. A "conta irmã" do cenário é uma conta paga
-- (transferência DONE) de 4.000 do mesmo fornecedor, com o registro do pagamento no dia de ontem.
SELECT pg_temp.dono();
UPDATE public.contas_pagar SET data_pagamento = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1,
       data_vencimento = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE id = (SELECT conta FROM v_irma);
UPDATE public.asaas_transfers SET created_at = (now() AT TIME ZONE 'America/Sao_Paulo') - interval '1 day' WHERE conta_pagar_id = (SELECT conta FROM v_irma);
UPDATE public.movimentacoes SET data_movimentacao = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE conta_pagar_id = (SELECT conta FROM v_irma);
UPDATE private.saidas_registradas SET registrado_em = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 + time '12:00',
       data_informada = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE conta_pagar_id = (SELECT conta FROM v_irma);
