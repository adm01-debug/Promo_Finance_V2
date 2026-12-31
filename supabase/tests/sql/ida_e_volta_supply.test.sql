-- ============================================================
-- pgTAP: ida e volta do pagamento com o Promo Supply (E273), com a alçada
--   pagamento.solicitado -> contas a pagar -> aprovação por faixa -> PIX
--   reservado -> transferência confirmada -> pagamento.efetuado na saída
-- O PIX aqui é simulado: a linha de asaas_transfers vira DONE por UPDATE.
--   psql "$DATABASE_URL" -f supabase/tests/sql/ida_ev_volta_supply.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(44);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TABLE IF NOT EXISTS public._t_chaves (n bigint PRIMARY KEY);
INSERT INTO public._t_chaves (n) VALUES (0) ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION pg_temp.nova() RETURNS uuid LANGUAGE sql AS $$
  WITH u AS (UPDATE public._t_chaves SET n = n + 1 RETURNING n)
  SELECT md5(clock_timestamp()::text || random()::text || n::text)::uuid FROM u;
$$;
CREATE TEMP TABLE _fx AS
SELECT pg_temp.nova() AS lanca, pg_temp.nova() AS analista, pg_temp.nova() AS diretora,
       pg_temp.nova() AS empresa, pg_temp.nova() AS empresa2,
       pg_temp.nova() AS oc_outra, pg_temp.nova() AS ev_outra,
       pg_temp.nova() AS oc, pg_temp.nova() AS oc_pequena,
       pg_temp.nova() AS oc_barrada,
       pg_temp.nova() AS ev, pg_temp.nova() AS ev_rep, pg_temp.nova() AS ev_triagem, pg_temp.nova() AS ev_pequena, pg_temp.nova() AS ev_barrado, pg_temp.nova() AS ev_triagem_sem_alcada, pg_temp.nova() AS ev_p3,
       pg_temp.nova() AS pag1, pg_temp.nova() AS pag2, pg_temp.nova() AS pag3,
       pg_temp.nova() AS pag_sem_alcada,
       pg_temp.nova() AS admin, pg_temp.nova() AS ev_alta, pg_temp.nova() AS oc_alta,
       pg_temp.nova() AS pag_alta;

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
WHERE NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = _fx.empresa);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa2, lanca, '_t outra pagadora', '11222333000181' FROM _fx
WHERE NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = _fx.empresa2);
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u)
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u) ON CONFLICT DO NOTHING;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx ON CONFLICT DO NOTHING;
-- O admin recebe o alerta do PIX pago fora da alçada, junto com quem aprova.
INSERT INTO auth.users (id, email) SELECT admin, admin::text || '@teste.invalid' FROM _fx;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT admin, 'admin', true FROM _fx ON CONFLICT DO NOTHING;

/* Envelope de registrar_pedido_pagamento (Supply): CNPJ so com digitos. */
CREATE FUNCTION pg_temp.pedido(p_oc uuid, p_numero text, p_total numeric, p_parcelas jsonb,
                               p_cnpj_pagadora text DEFAULT '11444777000161',
                               p_cnpj text DEFAULT '33000167000101', p_razao text DEFAULT '_t Fabricante',
                               p_tenant uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_pag uuid; empresa_pg uuid; empresa2 uuid; v_cnpj text;
BEGIN
  SELECT empresa_id INTO v_pag FROM public.contas_pagar WHERE id = pg_temp.conta(p_oc, 1);
  SELECT f.empresa, f.empresa2 INTO empresa_pg, empresa2 FROM _fx f;
  v_cnpj := CASE WHEN p_cnpj_pagadora = '11444777000161' AND v_pag = empresa2 THEN '11222333000181' ELSE p_cnpj_pagadora END;
  RETURN jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor',
                                     'cnpj', p_cnpj, 'razao_social', p_razao),
    'empresa_pagadora', jsonb_build_object('tenant_id', COALESCE(p_tenant, empresa_pg), 'cnpj', v_cnpj, 'razao_social', '_t pagadora'),
    'prioridade', 'diaria', 'forma_pagamento', 'pix', 'solicitante_id', pg_temp.nova(), 'parcelas', p_parcelas);
END $$;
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
-- Chave PIX do fornecedor, cadastrada pelo lançador e validada por vídeo há mais de 24 h.
CREATE FUNCTION pg_temp.chave_pix(p_fornecedor uuid, p_email text, p_titular text DEFAULT '33000167000101') RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  IF p_fornecedor IS NULL THEN RETURN NULL; END IF;
  SELECT id INTO v_id FROM public.fornecedor_chaves_pix WHERE fornecedor_id = p_fornecedor AND chave_pix = p_email;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  PERFORM pg_temp.como((SELECT lanca FROM _fx));
  v_id := public.cadastrar_chave_pix_fornecedor(p_fornecedor, p_email, 'EMAIL', p_titular);
  PERFORM pg_temp.como((SELECT analista FROM _fx));
  PERFORM public.validar_chave_pix_fornecedor(v_id, 'gravacao-de-teste');
  PERFORM pg_temp.dono();
  UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours' WHERE id = v_id;
  RETURN v_id;
END $$;
CREATE FUNCTION pg_temp.reservar(p_conta uuid, p_valor numeric, p_idem text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  SELECT public.reservar_pix_fornecedor(lanca, empresa, p_conta, p_valor, p_idem, NULL, '_t', false) INTO v FROM _fx;
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.pix_confirmado(p_conta uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_t uuid;
BEGIN
  -- A PSP confirma o PIX; a linha nasce DONE como o webhook do banco a deixaria.
  SELECT id INTO v_t FROM public.asaas_transfers WHERE conta_pagar_id = p_conta AND status = 'DONE';
  IF v_t IS NULL THEN
    UPDATE public.asaas_transfers SET status = 'DONE', asaas_id = '_t_' || p_conta
     WHERE id = (SELECT id FROM public.asaas_transfers WHERE conta_pagar_id = p_conta ORDER BY created_at DESC LIMIT 1)
    RETURNING id INTO v_t;
  END IF;
  IF v_t IS NULL THEN
    INSERT INTO public.asaas_transfers (empresa_id, conta_pagar_id, fornecedor_id, valor, status, asaas_id, idempotency_key)
    SELECT c.empresa_id, c.id, c.fornecedor_id, c.valor, 'DONE', '_t_' || c.id, '_t_pix_' || c.id
      FROM public.contas_pagar c WHERE c.id = p_conta
    RETURNING id INTO v_t;
  END IF;
  RETURN v_t;
END $$;
CREATE FUNCTION pg_temp.confirmar_valor(p_conta uuid, p_tamanho integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_t uuid; v jsonb;
BEGIN
  PERFORM pg_temp.dono();
  v_t := pg_temp.pix_confirmado(p_conta);
  PERFORM pg_temp.como_servico();
  v := public.registrar_comprovante_pagamento_pix(v_t, '_t/' || v_t || '.pdf', 'application/pdf', p_tamanho, repeat('a', 64),
    'https://exemplo.supabase.co/storage/v1/object/sign/comprovantes-financeiro/_t.pdf?token=t', now() + interval '7 days', DATE '2031-03-10');
  PERFORM pg_temp.dono();
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar(p_conta uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT pg_temp.confirmar_valor(p_conta, 1234)
$$;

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
CREATE TEMP TABLE v_volta AS SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) AS r FROM _fx;
SELECT is((SELECT r ->> 'emitido' FROM v_volta), 'true', 'pagamento confirmado publica pagamento.efetuado');
SELECT is((SELECT ids ->> 'supply_pedido_compra_id' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM v_volta)),
          (SELECT oc::text FROM _fx), 'com o mesmo identificador da ordem de compra');
SELECT is((SELECT dados ->> 'idempotency_key' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM v_volta)),
          (SELECT 'pagamento.efetuado:' || oc || ':1' FROM _fx), 'com a chave da parcela que o Supply enviou');
SELECT is((SELECT dados ->> 'supply_pagamento_id' FROM public.outbox WHERE evento_id = (SELECT (r ->> 'evento_id')::uuid FROM v_volta)),
          (SELECT pag1::text FROM _fx), 'e com o pagamento do Supply');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc::text), 1,
          'um aviso por parcela');
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) ->> 'motivo' FROM _fx), 'ja_emitido', 'confirmar de novo não repete o aviso');

-- Pelo caminho normal (comprovante e transferência), para provar que o bloqueio é da alçada e não da validação.
CREATE FUNCTION pg_temp.registrar(p_oc uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_t uuid; v jsonb; c uuid;
BEGIN
  SELECT conta_pagar_id INTO c FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = p_oc AND parcela = 1;
  -- O Supply só registra comprovante de PIX que a PSP confirmou: sem transferência DONE, não há o que registrar.
  -- A consulta é como dono: em service_role a RLS esconde a reserva, e o dono não é quem assina o comprovante.
  SELECT id INTO v_t FROM public.asaas_transfers WHERE conta_pagar_id = c AND status = 'DONE';
  IF v_t IS NULL THEN
    -- Barrado na alçada não tem reserva, mas o PIX saiu: a PSP confirmou. A linha só existe para provar
    -- que o motivo da recusa é a alçada, não a falta do comprovante.
    PERFORM pg_temp.dono();
    v_t := pg_temp.pix_confirmado(c);
  END IF;
  PERFORM pg_temp.como_servico();
  IF v_t IS NOT NULL THEN
    v := public.registrar_comprovante_pagamento_pix(v_t, '_t/' || v_t || '.pdf', 'application/pdf', 1234, repeat('a', 64),
      'https://exemplo.supabase.co/storage/v1/object/sign/comprovantes-financeiro/_t.pdf?token=t', now() + interval '7 days', DATE '2031-03-10');
  END IF;
  PERFORM pg_temp.dono();
  RETURN COALESCE(v, jsonb_build_object('emitido', false, 'motivo', 'sem_comprovante'));
END $$;
-- 3. Alçada na saída: sem aprovação, o dinheiro não é anunciado como pago ----------------------------------
-- A ordem barrada é de outro fabricante: 3.300 não somam com a parcela de 4.000 que já saiu para o primeiro,
-- e a de 3.300 é lida pelo total dela.
-- A parcela entra depois da triagem: a ida (cenário 5) só acontece depois, e o dia "hoje" é lido agora.
SELECT ok(pg_temp.receber(ev_triagem_sem_alcada, 'triagem.aprovada', oc_barrada, jsonb_build_object('compra', jsonb_build_object('id', oc_barrada), 'liberacao', 'total', 'quantidade_aprovada', 100)), 'triagem da ordem barrada pela alçada') FROM _fx;
SELECT pg_temp.receber(ev_barrado, 'pagamento.solicitado', oc_barrada, pg_temp.pedido(oc_barrada, '_t-OC-4', 3300, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_barrada || ':1', 'gatilho', 'triagem_aprovada', 'percentual', 100, 'valor', 3300, 'vencimento', DATE '2031-03-10')),
  '11444777000161', '44888111000122', '_t Fabricante Barrado', NULL)) FROM _fx;
-- O PIX sai sem a assinatura da diretora: com a chave do outro fabricante pronta, a recusa que sobra é a da alçada.
SELECT pg_temp.chave_pix((SELECT fornecedor_id FROM public.contas_pagar, _fx WHERE id = pg_temp.conta(oc_barrada, 1)),
                        'pix@fabricantebarrado.invalid', '44888111000122');
SELECT is((pg_temp.reservar(pg_temp.conta(oc_barrada, 1), 3300, '_t4')) ->> 'codigo', 'sem_aprovacao_na_alcada', 'sem aprovação na alçada não há PIX') FROM _fx;
CREATE TEMP TABLE v_barrado AS SELECT pg_temp.registrar(oc_barrada) AS r FROM _fx;
SELECT is((SELECT r ->> 'emitido' FROM v_barrado), 'false', 'sem aprovação na alçada não publica pagamento');
SELECT is((SELECT r ->> 'motivo' FROM v_barrado), 'sem_aprovacao_na_alcada', 'e diz por quê');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc_barrada::text), 0,
          'e o Supply não recebe aviso de pagamento barrado pela alçada');

-- 5. Triagem aprovada libera o saldo ---------------------------------------------------------------
SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada', oc, jsonb_build_object('compra', jsonb_build_object('id', oc), 'liberacao', 'total', 'quantidade_aprovada', 100)), 'triagem aprovada recebida') FROM _fx;
SELECT is((SELECT liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc AND parcela = 2),
          'liberada', 'saldo liberado');

-- 6. Faixa do analista, do começo ao fim -------------------------------------------------------------
SELECT pg_temp.receber(ev_p3, 'pagamento.solicitado', oc_pequena, pg_temp.pedido(oc_pequena, '_t-OC-2', 900, jsonb_build_array(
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

-- 8. Pago fora da alçada avisa o admin e quem aprova (E273, 10845) ---------------------------------------
-- O dinheiro já saiu: o retorno sozinho não acorda ninguém.
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_tipo = 'conta_pagar'
              AND a.entidade_id = pg_temp.conta(oc_barrada, 1)), 4,
          'pago fora da alçada grava alerta para o admin e quem aprova, uma vez por pessoa');
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_id = pg_temp.conta(oc_barrada, 1)
              AND a.mensagem LIKE '%' || pg_temp.pix_confirmado(pg_temp.conta(oc_barrada, 1))::text || '%'), 4,
          'o alerta aponta a transferência que já saiu');
SELECT is((SELECT count(DISTINCT a.user_id)::int FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_id = pg_temp.conta(oc_barrada, 1)
              AND a.user_id IN (admin, diretora, analista)), 3,
          'chega ao admin, à diretora e ao analista');
SELECT is((SELECT a.status FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_id = pg_temp.conta(oc_barrada, 1) AND a.user_id = admin), 'pendente',
          'o alerta nasce pendente para o sininho');
-- Chamar a saída de novo (a edge repete a chamada quando o retorno não é 'emitido') não repete o alerta.
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc_barrada, 1)) ->> 'motivo' FROM _fx), 'sem_aprovacao_na_alcada',
          'a saída repetida continua barrada');
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_id = pg_temp.conta(oc_barrada, 1)), 4,
          'e não grava o alerta de novo');

-- 9. Aprovada por R$ 4.000 e alterada para R$ 40.000: recusa na saída e avisa (10845) ---------------------
SELECT pg_temp.receber(ev_alta, 'pagamento.solicitado', oc_alta, pg_temp.pedido(oc_alta, '_t-OC-5', 4000, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_alta || ':1', 'pagamento_id', pag_alta, 'percentual', 100, 'valor', 4000, 'gatilho', 'entrada', 'vencimento', DATE '2031-03-10')),
  '11444777000161', '55666777000188', '_t Fabricante Alto', NULL)) FROM _fx;
SELECT pg_temp.chave_pix((SELECT fornecedor_id FROM public.contas_pagar, _fx WHERE id = pg_temp.conta(oc_alta, 1)),
                        'pix@fabricantealto.invalid', '55666777000188');
SELECT is(pg_temp.aprovar(pg_temp.conta(oc_alta, 1), diretora), 'aprovado', 'OC de R$ 4.000 aprovada pela diretora') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc_alta, 1), 4000, '_t5') ->> 'liberado', 'true', 'aprovada: PIX reservado') FROM _fx;
-- O fornecedor reemite o pedido com o preço novo depois do PIX reservado.
UPDATE public.contas_pagar SET valor = 40000 WHERE id = (SELECT pg_temp.conta(oc_alta, 1) FROM _fx);
UPDATE public.pagamento_solicitado_parcelas SET valor_solicitado = 40000 WHERE conta_pagar_id = (SELECT pg_temp.conta(oc_alta, 1) FROM _fx);
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc_alta, 1)) ->> 'emitido' FROM _fx), 'false',
          'conta alterada para R$ 40.000 depois da aprovação: o Supply não recebe pagamento');
SELECT is((SELECT pg_temp.confirmar_valor(pg_temp.conta(oc_alta, 1), 4321) ->> 'motivo' FROM _fx), 'sem_aprovacao_na_alcada',
          'e o motivo é a alçada vigente');
SELECT ok((SELECT count(*) FROM public.alertas a, _fx
            WHERE a.tipo = 'alcada' AND a.entidade_id = pg_temp.conta(oc_alta, 1) AND a.user_id IN (admin, diretora)) > 0,
          'e grava o alerta de PIX pago fora da alçada');
SELECT pg_temp.receber(ev_triagem, 'triagem.aprovada', oc, jsonb_build_object('compra', jsonb_build_object('id', oc), 'liberacao', 'total', 'quantidade_aprovada', 100));

-- 10. Barrado pelas duas pontas: quem não tem a alçada recusa na entrada e na saída (10845) ----------------
-- O próprio analista tenta aprovar a parcela de 4.000 da OC de 8.000 (entrada) e o PIX dela é recusado.
SELECT is(pg_temp.aprovar(pg_temp.conta(oc, 2), analista), 'alcada_insuficiente',
          'sem alçada: a entrada recusa a parcela de R$ 4.000 da OC de R$ 8.000') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
