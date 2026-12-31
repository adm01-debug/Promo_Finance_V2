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
SELECT plan(39);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa, gen_random_uuid() AS empresa2,
       gen_random_uuid() AS oc_outra, gen_random_uuid() AS ev_outra,
       gen_random_uuid() AS oc, gen_random_uuid() AS oc_pequena,
       gen_random_uuid() AS oc_pequena2, gen_random_uuid() AS oc_sem_alcada,
       gen_random_uuid() AS ev, gen_random_uuid() AS ev_rep, gen_random_uuid() AS ev_triagem, gen_random_uuid() AS ev_pequena, gen_random_uuid() AS ev_pequena2, gen_random_uuid() AS ev_sem_alcada,
       gen_random_uuid() AS pag1, gen_random_uuid() AS pag2, gen_random_uuid() AS pag3, gen_random_uuid() AS pag4, gen_random_uuid() AS pag_sem_alcada;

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
SELECT pg_temp.dono();
GRANT SELECT ON _fx TO PUBLIC;

INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, lanca, '_t pagadora', '11.444.777/0001-61' FROM _fx
UNION ALL SELECT empresa2, lanca, '_t outra pagadora', '11222333000181' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u)
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx;

-- Envelope de registrar_pedido_pagamento (Supply): CNPJ só com dígitos.
CREATE FUNCTION pg_temp.pedido(p_oc uuid, p_numero text, p_total numeric, p_parcelas jsonb, p_cnpj_pagadora text DEFAULT '11444777000161') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'fornecedor_id', md5(p_oc::text)::uuid,
                                     'cnpj', '33000167000101', 'razao_social', '_t Fabricante ' || left(p_oc::text, 8)),
    'empresa_pagadora', jsonb_build_object('tenant_id', gen_random_uuid(), 'cnpj', p_cnpj_pagadora, 'razao_social', '_t pagadora'),
    'prioridade', 'diaria', 'forma_pagamento', 'pix', 'solicitante_id', gen_random_uuid(), 'parcelas', p_parcelas)
$$;
CREATE FUNCTION pg_temp.receber(p_ev uuid, p_tipo text, p_oc uuid, p_dados jsonb) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v boolean;
BEGIN
  PERFORM pg_temp.como_servico();
  v := public.eventos_receber(p_ev, p_tipo, 'supply', now(), jsonb_build_object('supply_pedido_compra_id', p_oc), p_dados);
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
    -- A abertura da solicitação é do próprio solicitante: o pedido de aprovação nasce com ele.
    PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
    INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por, status, solicitado_em)
    SELECT lanca, p_conta, lanca, 'pendente', clock_timestamp() FROM _fx RETURNING id INTO v_sol;
  END IF;
  PERFORM pg_temp.como(p_quem);
  v := public.aprovar_solicitacao_pagamento(v_sol) ->> 'status';
  RETURN v;
EXCEPTION WHEN insufficient_privilege THEN RETURN SQLERRM;
END $$;
-- Empurra as contas de uma ordem para outro dia: a alçada soma o que saiu no dia do pagamento.
CREATE FUNCTION pg_temp.separar_conta(p_oc uuid, p_dia date) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  UPDATE public.contas_pagar SET data_vencimento = p_dia, data_pagamento = p_dia,
         created_at = p_dia::timestamptz, updated_at = p_dia::timestamptz
   WHERE id IN (SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = p_oc);
END $$;
-- Ordem propria tem dia proprio: sem isso o que "ja saiu" de outra ordem aparece aqui.
CREATE FUNCTION pg_temp.mudar_dia(p_conta uuid, p_dia date) RETURNS void LANGUAGE sql AS $$
  UPDATE public.contas_pagar SET data_vencimento = p_dia, data_pagamento = p_dia,
         created_at = p_dia::timestamptz, updated_at = p_dia::timestamptz WHERE id = p_conta
$$;
CREATE FUNCTION pg_temp.reservar(p_conta uuid, p_valor numeric, p_idem text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  SELECT public.reservar_pix_fornecedor(lanca, empresa, p_conta, p_valor, p_idem, NULL, '_t', false) INTO v FROM _fx;
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar_valor(p_conta uuid, p_valor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_t uuid; v jsonb;
BEGIN
  -- O banco confirma o PIX como dono: o servidor (service_role) nao enxerga a transferencia por causa da RLS.
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  -- A confirmação só aceita PIX que o banco marcou como feito: o asaas_id sai do próprio id (a coluna é única).
  UPDATE public.asaas_transfers SET status = 'DONE' WHERE conta_pagar_id = p_conta RETURNING id INTO v_t;
  UPDATE public.asaas_transfers SET asaas_id = '_t_' || v_t WHERE id = v_t;
  PERFORM pg_temp.como_servico();
  -- O 4o parametro e o tamanho do arquivo (bytes), nao o valor pago: comprovante de teste tem 2.500 bytes.
  v := public.registrar_comprovante_pagamento_pix(v_t, '_t/' || v_t || '.pdf', 'application/pdf', 2500, repeat('a', 64),
    'https://exemplo.supabase.co/storage/v1/object/sign/comprovantes-financeiro/_t.pdf?token=t', now() + interval '7 days');
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar(p_conta uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT pg_temp.confirmar_valor(p_conta, 1234)
$$;
-- Confirmação que pode ser lida mesmo quando o aviso não sai: devolve só o evento
-- que ESTA conta publicou (o mesmo fornecedor aparece em mais de um cenário).
CREATE FUNCTION pg_temp.confirmar_aviso(p_conta uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_r jsonb; v_t uuid;
BEGIN
  PERFORM pg_temp.como_servico();
  -- a RLS da transferencia vale para o service_role: a leitura volta ao dono depois de entrar no papel.
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  SELECT id INTO v_t FROM public.asaas_transfers WHERE conta_pagar_id = p_conta ORDER BY created_at LIMIT 1;
  v_r := pg_temp.confirmar_valor(p_conta, 1234);
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  IF v_r ->> 'emitido' = 'true' THEN RETURN (v_r ->> 'evento_id')::uuid; END IF;
  IF v_r ->> 'motivo' = 'ja_emitido' THEN RETURN (v_r ->> 'evento_id')::uuid; END IF;
  RETURN (SELECT pagamento_efetuado_evento_id FROM public.asaas_transfers WHERE id = v_t);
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
-- Quem cadastra mantém a chave na empresa pagadora; quem valida ocupa papel de alcada do
-- financeiro e enxerga a empresa. Aqui a mesma pessoa do grupo faz as duas coisas.
CREATE TEMP TABLE _k (fornecedor uuid, id uuid);
GRANT ALL ON _k TO PUBLIC;
INSERT INTO _k SELECT c.fornecedor_id FROM public.contas_pagar c, _fx WHERE c.id = pg_temp.conta(oc, 1);
SELECT pg_temp.como((SELECT diretora FROM _fx));
UPDATE _k SET id = public.cadastrar_chave_pix_fornecedor(fornecedor, 'pix@fabricante.invalid', 'EMAIL', '33000167000101');
SELECT pg_temp.como((SELECT diretora FROM _fx));
SELECT lives_ok($$SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _k), 'gravacao-de-teste') FROM _fx$$, 'chave validada com a gravação');
SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours' WHERE id = (SELECT id FROM _k);

SELECT is(pg_temp.reservar(pg_temp.conta(oc, 1), 4000, '_t1') ->> 'liberado', 'true', 'aprovada na alçada: PIX reservado') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc, 2), 4000, '_t2') ->> 'codigo', 'parcela_aguardando_gatilho',
          'saldo do fabricado espera a triagem') FROM _fx;

-- 4. Volta: transferência confirmada publica pagamento.efetuado ---------------------------------
-- O pagamento do Supply é lido da conta: o evento pode não trazer `supply_pagamento_id`
-- (dados nulos saem com jsonb_strip_nulls), mas a conta guarda o vínculo.
CREATE TEMP TABLE v_volta AS
SELECT pg_temp.confirmar_aviso(pg_temp.conta(oc, 1)) AS ev,
       (SELECT c.metadata ->> 'supply_pagamento_id' FROM public.contas_pagar c, _fx WHERE c.id = pg_temp.conta(oc, 1)) AS pag
FROM _fx;
SELECT ok((SELECT ev FROM v_volta) IS NOT NULL, 'pagamento confirmado publica pagamento.efetuado');
SELECT is((SELECT ids ->> 'supply_pedido_compra_id' FROM public.outbox WHERE evento_id = (SELECT ev FROM v_volta)),
          (SELECT oc::text FROM _fx), 'com o mesmo identificador da ordem de compra');
SELECT is((SELECT dados ->> 'idempotency_key' FROM public.outbox WHERE evento_id = (SELECT ev FROM v_volta)),
          (SELECT 'pagamento.efetuado:' || oc || ':1' FROM _fx), 'com a chave da parcela que o Supply enviou');
SELECT is((SELECT pag FROM v_volta), (SELECT pag1::text FROM _fx), 'e com o pagamento do Supply');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc::text), 1,
          'um aviso por parcela');
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) ->> 'motivo' FROM _fx), 'ja_emitido', 'confirmar de novo não repete o aviso');

-- 3. Alçada na saída: sem aprovação, o dinheiro não é anunciado como pago (E273) ---------------------------
-- Duas ordens do mesmo fornecedor, na mesma empresa de pagamento, em dias separados. A primeira passa;
-- a segunda, somada ao que já saiu no dia, passa do teto e o aviso ao Supply é barrado pela alçada.
-- Só a aprovação da segunda ordem NÃO pode ser lançada aqui: o que se prova é o pagamento sem aprovação na saída.
-- Dia próprio: o teste roda em Postgres descartável e não depende de quanto "saiu" em outro teste hoje.
SELECT pg_temp.separar_conta(oc_sem_alcada, DATE '2031-03-09') FROM _fx;
SELECT ok(pg_temp.receber(ev_pequena, 'pagamento.solicitado', oc_pequena, pg_temp.pedido(oc_pequena, '_t-OC-6', 8000, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_pequena || ':1', 'percentual', 50, 'valor', 4000, 'gatilho', 'entrada', 'vencimento', DATE '2031-03-12'),
  jsonb_build_object('parcela', 2, 'idempotency_key', oc_pequena || ':2', 'percentual', 50, 'valor', 4000, 'gatilho', 'triagem_aprovada', 'vencimento', DATE '2031-06-10')))), 'a mesma coisa para a segunda ordem') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc_pequena), 2, 'segunda ordem de 8.000 em duas parcelas: duas contas') FROM _fx;
SELECT pg_temp.separar_conta(oc_pequena, DATE '2031-03-12') FROM _fx;
-- O banco confirma o PIX da segunda ordem: transferência já posta em DONE, como o caso real (PIX lançado antes da E273).
DO $$
DECLARE v_conta uuid;
BEGIN
  SELECT pg_temp.conta(oc_pequena, 1) INTO v_conta FROM _fx;
  INSERT INTO public.asaas_transfers (id, conta_pagar_id, valor, status, chave_pix, created_at)
  SELECT gen_random_uuid(), v_conta, 4000, 'DONE', 'chave-' || v_conta, now()
   WHERE NOT EXISTS (SELECT 1 FROM public.asaas_transfers t WHERE t.conta_pagar_id = v_conta);
END $$;
SELECT pg_temp.como_servico();
-- A saída soma o PIX desta ordem (4.000) e o de outra, do mesmo fornecedor, que saiu no mesmo dia: 8.000, acima do teto.
CREATE TEMP TABLE v_irma AS
SELECT gen_random_uuid() AS conta, c.empresa_id, c.fornecedor_id
  FROM public.contas_pagar c
 WHERE c.id = (SELECT p.conta_pagar_id FROM public.pagamento_solicitado_parcelas p, _fx
                WHERE p.supply_pedido_compra_id = oc_sem_alcada AND p.parcela = 2);
INSERT INTO public.contas_pagar (id, valor, data_vencimento, status, empresa_id, fornecedor_id)
SELECT conta, 4000, DATE '2031-03-12', 'pendente', empresa_id, fornecedor_id FROM v_irma;
-- Data de hoje, como o banco confirma: a alçada vê o que saiu de verdade, e não o dia que o cenário pediu.
INSERT INTO public.asaas_transfers (id, conta_pagar_id, empresa_id, valor, status, chave_pix, idempotency_key, asaas_id, created_at)
SELECT gen_random_uuid(), conta, empresa_id, 4000, 'DONE', 'chave-irma-' || conta, 'irma-' || conta, 'irma-' || conta, now() FROM v_irma;
CREATE TEMP TABLE v_sem_alcada AS
SELECT pg_temp.confirmar(pg_temp.conta(oc_pequena, 1)) AS r FROM _fx;
SELECT is((SELECT r ->> 'emitido' FROM v_sem_alcada), 'false', 'somado o que já saiu, passa do teto: não publica pagamento');
SELECT is((SELECT r ->> 'motivo' FROM v_sem_alcada), 'sem_aprovacao_na_alcada', 'e diz por quê');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc_pequena::text), 0,
          'e o Supply não recebe aviso de pagamento barrado pela alçada');
SELECT is((SELECT pagamento_efetuado_evento_id FROM public.asaas_transfers t WHERE t.conta_pagar_id = (SELECT pg_temp.conta(oc_pequena, 1) FROM _fx)), NULL::uuid,
          'e a transferência fica sem evento de pagamento');

-- 5. Triagem aprovada libera o saldo ---------------------------------------------------------------
SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada', oc, jsonb_build_object('compra', jsonb_build_object('id', oc), 'liberacao', 'total', 'quantidade_aprovada', 100)), 'triagem aprovada recebida') FROM _fx;
SELECT is((SELECT liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc AND parcela = 2),
          'liberada', 'saldo liberado');

-- 6. Faixa do analista, do começo ao fim -------------------------------------------------------------
-- Dia próprio de cada ordem anterior: o cenário conta só o que ele mesmo fez sair.
-- O que saiu entra como saída registrada (o PIX do cenário 3 não é visto pela regra de alçada).
SELECT pg_temp.separar_conta(oc, (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) FROM _fx;
SELECT pg_temp.separar_conta(oc_pequena, (now() AT TIME ZONE 'America/Sao_Paulo')::date) FROM _fx;
SELECT pg_temp.mudar_dia((SELECT conta FROM v_irma), (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) FROM _fx;
INSERT INTO public.movimentacoes (empresa_id, conta_pagar_id, data_movimentacao, valor, tipo, descricao)
SELECT empresa, conta, (now() AT TIME ZONE 'America/Sao_Paulo')::date - 2, 4000, 'saida', '_t irma saiu'
  FROM _fx, v_irma WHERE false;
-- Ordem própria: duas ordens do mesmo fornecedor no mesmo dia publicam o MESMO aviso
-- (a chave da parcela usa o número que o Supply manda). Isso é assunto próprio.
SELECT pg_temp.receber(ev_pequena2, 'pagamento.solicitado', oc_pequena2, pg_temp.pedido(oc_pequena2, '_t-OC-5', 900, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_pequena2 || ':1', 'pagamento_id', pag4, 'percentual', 100, 'valor', 900, 'gatilho', 'entrada', 'vencimento', (now() AT TIME ZONE 'America/Sao_Paulo')::date + 10)))) FROM _fx;
-- O que já saiu entra uma vez só: 4.400 de ontem (4.000 da ordem irmã + 400 da parcela paga no cenário 3),
-- mais o total da ordem nova (900) = 5.300. A dupla contagem do defeito somava a parcela paga de novo
-- (pelo valor cheio da conta, 4.000) e dava 8.400, recusando o analista sem nada errado ter acontecido.
CREATE TEMP TABLE v_saiu6 AS SELECT sum(q.valor) AS v FROM private.contas_que_somam(
    (SELECT pg_temp.conta(oc_pequena2, 1) FROM _fx), (now() AT TIME ZONE 'America/Sao_Paulo')::date) q
  WHERE q.no_dia AND q.conta_pagar_id <> (SELECT pg_temp.conta(oc_pequena2, 1) FROM _fx);
SELECT is((SELECT v FROM v_saiu6), 4400::numeric, 'o que sai hoje para o fornecedor soma 4.400, uma vez cada');
CREATE TEMP TABLE v_alcada6 AS SELECT private.valor_para_alcada(pg_temp.conta(oc_pequena2, 1), 500) AS v FROM _fx;
SELECT is((SELECT v FROM v_alcada6), 5300::numeric, 'alçada de 5.300: o que saiu ontem mais a ordem nova');
SELECT is(pg_temp.aprovar(pg_temp.conta(oc_pequena2, 1), analista), 'aprovado', 'R$ 5.300 no dia: analista aprova') FROM _fx;
-- O PIX sai pelo valor da conta (4.000 de uma parcela de 4.000): o total de 8.000 da ordem, como na saída.
CREATE TEMP TABLE v_res6 AS SELECT pg_temp.reservar(pg_temp.conta(oc_pequena2, 1), 900, '_t3') AS r FROM _fx;
SELECT is((SELECT r ->> 'liberado' FROM v_res6), 'true', 'PIX reservado') FROM _fx;
SELECT is((SELECT r ->> 'codigo' FROM v_res6), NULL, 'sem recusa') FROM _fx;

-- 7. Mesmo fornecedor pago por outra empresa do grupo ------------------------------------------------------
SELECT pg_temp.receber(ev_outra, 'pagamento.solicitado', oc_outra, pg_temp.pedido(oc_outra, '_t-OC-3', 100, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_outra || ':1', 'percentual', 100, 'valor', 100, 'gatilho', 'entrada', 'vencimento', DATE '2031-04-10')),
  '11222333000181')) FROM _fx;
SELECT is((SELECT erro FROM public.evento_inbox_erros e, _fx WHERE e.evento_id = ev_outra), NULL, 'segundo pagador não é recusado por fornecedor repetido');
SELECT is((SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = (SELECT pg_temp.conta(oc_outra, 1) FROM _fx)), (SELECT empresa2 FROM _fx),
          'e a conta nasce na empresa certa');

SELECT * FROM finish();
ROLLBACK;

-- O que saiu ONTEM não se soma ao que vence hoje. A "conta irmã" do cenário é uma conta paga
-- (transferência DONE) de 4.000 do mesmo fornecedor, com o registro do pagamento no dia de ontem.
SELECT pg_temp.dono();
UPDATE public.contas_pagar SET data_pagamento = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1,
       data_vencimento = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE id = (SELECT conta FROM v_irma);
UPDATE public.asaas_transfers SET created_at = (now() AT TIME ZONE 'America/Sao_Paulo') - interval '1 day' WHERE conta_pagar_id = (SELECT conta FROM v_irma);
UPDATE public.movimentacoes SET data_movimentacao = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE conta_pagar_id = (SELECT conta FROM v_irma);
UPDATE private.saidas_registradas SET registrado_em = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 + time '12:00',
       data_informada = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 WHERE conta_pagar_id = (SELECT conta FROM v_irma);
SELECT pg_temp.separar_conta(oc_pequena, (now() AT TIME ZONE 'America/Sao_Paulo')::date) FROM _fx;o com o Promo Supply (E273), com a alçada
--   pagamento.solicitado -> contas a pagar -> aprovação por faixa -> PIX
--   reservado -> transferência confirmada -> pagamento.efetuado na saída
-- O PIX aqui é simulado: a linha de asaas_transfers vira DONE por UPDATE.
--   psql "$DATABASE_URL" -f supabase/tests/sql/ida_e_volta_supply.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(39);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS lanca, gen_random_uuid() AS analista, gen_random_uuid() AS diretora,
       gen_random_uuid() AS empresa, gen_random_uuid() AS empresa2,
       gen_random_uuid() AS oc_outra, gen_random_uuid() AS ev_outra,
       gen_random_uuid() AS oc, gen_random_uuid() AS oc_pequena,
       gen_random_uuid() AS oc_pequena2, gen_random_uuid() AS oc_sem_alcada,
       gen_random_uuid() AS ev, gen_random_uuid() AS ev_rep, gen_random_uuid() AS ev_triagem, gen_random_uuid() AS ev_pequena, gen_random_uuid() AS ev_pequena2, gen_random_uuid() AS ev_sem_alcada,
       gen_random_uuid() AS pag1, gen_random_uuid() AS pag2, gen_random_uuid() AS pag3, gen_random_uuid() AS pag4, gen_random_uuid() AS pag_sem_alcada;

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
SELECT empresa, lanca, '_t pagadora', '11.444.777/0001-61' FROM _fx
UNION ALL SELECT empresa2, lanca, '_t outra pagadora', '11222333000181' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u)
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT u, 'financeiro', true FROM _fx, LATERAL (VALUES (lanca), (analista), (diretora)) v(u);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT analista, 'analista_financeiro' FROM _fx UNION ALL SELECT diretora, 'diretora_financeira' FROM _fx;

-- Envelope de registrar_pedido_pagamento (Supply): CNPJ só com dígitos.
CREATE FUNCTION pg_temp.pedido(p_oc uuid, p_numero text, p_total numeric, p_parcelas jsonb, p_cnpj_pagadora text DEFAULT '11444777000161') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'fornecedor_id', md5(p_oc::text)::uuid,
                                     'cnpj', '33000167000101', 'razao_social', '_t Fabricante ' || left(p_oc::text, 8)),
    'empresa_pagadora', jsonb_build_object('tenant_id', gen_random_uuid(), 'cnpj', p_cnpj_pagadora, 'razao_social', '_t pagadora'),
    'prioridade', 'diaria', 'forma_pagamento', 'pix', 'solicitante_id', gen_random_uuid(), 'parcelas', p_parcelas)
$$;
CREATE FUNCTION pg_temp.receber(p_ev uuid, p_tipo text, p_oc uuid, p_dados jsonb) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v boolean;
BEGIN
  PERFORM pg_temp.como_servico();
  PERFORM set_config('role', 'service_role', true);
  v := public.eventos_receber(p_ev, p_tipo, 'supply', now(), jsonb_build_object('supply_pedido_compra_id', p_oc), p_dados);
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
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
    -- A abertura da solicitação é do próprio solicitante: o pedido de aprovação nasce com ele.
    PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
    INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por, status, solicitado_em)
    SELECT lanca, p_conta, lanca, 'pendente', clock_timestamp() FROM _fx RETURNING id INTO v_sol;
  END IF;
  PERFORM pg_temp.como(p_quem);
  v := public.aprovar_solicitacao_pagamento(v_sol) ->> 'status';
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
EXCEPTION WHEN insufficient_privilege THEN RETURN SQLERRM;
END $$;
-- Empurra as contas de uma ordem para outro dia: a alçada soma o que saiu no dia do pagamento.
CREATE FUNCTION pg_temp.separar_conta(p_oc uuid, p_dia date) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  UPDATE public.contas_pagar SET data_vencimento = p_dia, data_pagamento = p_dia,
         created_at = p_dia::timestamptz, updated_at = p_dia::timestamptz
   WHERE id IN (SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = p_oc);
END $$;
-- Ordem propria tem dia proprio: sem isso o que "ja saiu" de outra ordem aparece aqui.
CREATE FUNCTION pg_temp.mudar_dia(p_conta uuid, p_dia date) RETURNS void LANGUAGE sql AS $$
  UPDATE public.contas_pagar SET data_vencimento = p_dia, data_pagamento = p_dia,
         created_at = p_dia::timestamptz, updated_at = p_dia::timestamptz WHERE id = p_conta
$$;
CREATE FUNCTION pg_temp.reservar(p_conta uuid, p_valor numeric, p_idem text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM pg_temp.como_servico();
  SELECT public.reservar_pix_fornecedor(lanca, empresa, p_conta, p_valor, p_idem, NULL, '_t', false) INTO v FROM _fx;
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar_valor(p_conta uuid, p_valor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_t uuid; v jsonb;
BEGIN
  -- O banco confirma o PIX como dono: o servidor (service_role) nao enxerga a transferencia por causa da RLS.
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  -- A confirmação só aceita PIX que o banco marcou como feito: o asaas_id sai do próprio id (a coluna é única).
  UPDATE public.asaas_transfers SET status = 'DONE' WHERE conta_pagar_id = p_conta RETURNING id INTO v_t;
  UPDATE public.asaas_transfers SET asaas_id = '_t_' || v_t WHERE id = v_t;
  PERFORM pg_temp.como_servico();
  -- O 4o parametro e o tamanho do arquivo (bytes), nao o valor pago: comprovante de teste tem 2.500 bytes.
  v := public.registrar_comprovante_pagamento_pix(v_t, '_t/' || v_t || '.pdf', 'application/pdf', 2500, repeat('a', 64),
    'https://exemplo.supabase.co/storage/v1/object/sign/comprovantes-financeiro/_t.pdf?token=t', now() + interval '7 days');
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.confirmar(p_conta uuid) RETURNS jsonb LANGUAGE sql AS $$
  SELECT pg_temp.confirmar_valor(p_conta, 1234)
$$;
-- Confirmação que pode ser lida mesmo quando o aviso não sai: devolve só o evento
-- que ESTA conta publicou (o mesmo fornecedor aparece em mais de um cenário).
CREATE FUNCTION pg_temp.confirmar_aviso(p_conta uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_r jsonb; v_t uuid;
BEGIN
  PERFORM pg_temp.como_servico();
  -- a RLS da transferencia vale para o service_role: a leitura volta ao dono depois de entrar no papel.
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  SELECT id INTO v_t FROM public.asaas_transfers WHERE conta_pagar_id = p_conta ORDER BY created_at LIMIT 1;
  v_r := pg_temp.confirmar_valor(p_conta, 1234);
  PERFORM set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  IF v_r ->> 'emitido' = 'true' THEN RETURN (v_r ->> 'evento_id')::uuid; END IF;
  IF v_r ->> 'motivo' = 'ja_emitido' THEN RETURN (v_r ->> 'evento_id')::uuid; END IF;
  RETURN (SELECT pagamento_efetuado_evento_id FROM public.asaas_transfers WHERE id = v_t);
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
SELECT lives_ok($$SELECT public.validar_chave_pix_fornecedor((SELECT id FROM _k), 'gravacao-de-teste') FROM _fx$$, 'chave validada com a gravação');
SELECT pg_temp.dono();
UPDATE public.fornecedor_chaves_pix SET cadastrada_em = now() - interval '25 hours' WHERE id = (SELECT id FROM _k);

SELECT is(pg_temp.reservar(pg_temp.conta(oc, 1), 4000, '_t1') ->> 'liberado', 'true', 'aprovada na alçada: PIX reservado') FROM _fx;
SELECT is(pg_temp.reservar(pg_temp.conta(oc, 2), 4000, '_t2') ->> 'codigo', 'parcela_aguardando_gatilho',
          'saldo do fabricado espera a triagem') FROM _fx;

-- 4. Volta: transferência confirmada publica pagamento.efetuado ---------------------------------
-- O pagamento do Supply é lido da conta: o evento pode não trazer `supply_pagamento_id`
-- (dados nulos saem com jsonb_strip_nulls), mas a conta guarda o vínculo.
CREATE TEMP TABLE v_volta AS
SELECT pg_temp.confirmar_aviso(pg_temp.conta(oc, 1)) AS ev,
       (SELECT c.metadata ->> 'supply_pagamento_id' FROM public.contas_pagar c, _fx WHERE c.id = pg_temp.conta(oc, 1)) AS pag
FROM _fx;
SELECT ok((SELECT ev FROM v_volta) IS NOT NULL, 'pagamento confirmado publica pagamento.efetuado');
SELECT is((SELECT ids ->> 'supply_pedido_compra_id' FROM public.outbox WHERE evento_id = (SELECT ev FROM v_volta)),
          (SELECT oc::text FROM _fx), 'com o mesmo identificador da ordem de compra');
SELECT is((SELECT dados ->> 'idempotency_key' FROM public.outbox WHERE evento_id = (SELECT ev FROM v_volta)),
          (SELECT 'pagamento.efetuado:' || oc || ':1' FROM _fx), 'com a chave da parcela que o Supply enviou');
SELECT is((SELECT pag FROM v_volta), (SELECT pag1::text FROM _fx), 'e com o pagamento do Supply');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc::text), 1,
          'um aviso por parcela');
SELECT is((SELECT pg_temp.confirmar(pg_temp.conta(oc, 1)) ->> 'motivo' FROM _fx), 'ja_emitido', 'confirmar de novo não repete o aviso');

-- 3. Alçada na saída: sem aprovação, o dinheiro não é anunciado como pago (E273) ---------------------------
-- Duas ordens do mesmo fornecedor, na mesma empresa de pagamento, em dias separados. A primeira passa;
-- a segunda, somada ao que já saiu no dia, passa do teto e o aviso ao Supply é barrado pela alçada.
-- Só a aprovação da segunda ordem NÃO pode ser lançada aqui: o que se prova é o pagamento sem aprovação na saída.
-- Dia próprio: o teste roda em Postgres descartável e não depende de quanto "saiu" em outro teste hoje.
SELECT pg_temp.separar_conta(oc_sem_alcada, DATE '2031-03-09') FROM _fx;
SELECT ok(pg_temp.receber(ev_pequena, 'pagamento.solicitado', oc_pequena, pg_temp.pedido(oc_pequena, '_t-OC-6', 8000, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_pequena || ':1', 'percentual', 50, 'valor', 4000, 'gatilho', 'entrada', 'vencimento', DATE '2031-03-12'),
  jsonb_build_object('parcela', 2, 'idempotency_key', oc_pequena || ':2', 'percentual', 50, 'valor', 4000, 'gatilho', 'triagem_aprovada', 'vencimento', DATE '2031-06-10')))), 'a mesma coisa para a segunda ordem') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc_pequena), 2, 'segunda ordem de 8.000 em duas parcelas: duas contas') FROM _fx;
SELECT pg_temp.separar_conta(oc_pequena, DATE '2031-03-12') FROM _fx;
SELECT pg_temp.dono();
-- O banco confirma o PIX da segunda ordem: transferência já posta em DONE, como o caso real (PIX lançado antes da E273).
DO $$
DECLARE v_conta uuid;
BEGIN
  SELECT pg_temp.conta(oc_pequena, 1) INTO v_conta FROM _fx;
  INSERT INTO public.asaas_transfers (id, conta_pagar_id, valor, status, chave_pix, created_at)
  SELECT gen_random_uuid(), v_conta, 4000, 'DONE', 'chave-' || v_conta, now()
   WHERE NOT EXISTS (SELECT 1 FROM public.asaas_transfers t WHERE t.conta_pagar_id = v_conta);
END $$;
SELECT pg_temp.como_servico();
-- A saída soma o PIX desta ordem (4.000) e o de outra, do mesmo fornecedor, que saiu no mesmo dia: 8.000, acima do teto.
SELECT pg_temp.dono();
CREATE TEMP TABLE v_irma AS
SELECT gen_random_uuid() AS conta, c.empresa_id, c.fornecedor_id
  FROM public.contas_pagar c
 WHERE c.id = (SELECT p.conta_pagar_id FROM public.pagamento_solicitado_parcelas p, _fx
                WHERE p.supply_pedido_compra_id = oc_sem_alcada AND p.parcela = 2);
INSERT INTO public.contas_pagar (id, valor, data_vencimento, status, empresa_id, fornecedor_id)
SELECT conta, 4000, DATE '2031-03-12', 'pendente', empresa_id, fornecedor_id FROM v_irma;
-- Data de hoje, como o banco confirma: a alçada vê o que saiu de verdade, e não o dia que o cenário pediu.
INSERT INTO public.asaas_transfers (id, conta_pagar_id, empresa_id, valor, status, chave_pix, idempotency_key, asaas_id, created_at)
SELECT gen_random_uuid(), conta, empresa_id, 4000, 'DONE', 'chave-irma-' || conta, 'irma-' || conta, 'irma-' || conta, now() FROM v_irma;
CREATE TEMP TABLE v_sem_alcada AS
SELECT pg_temp.confirmar(pg_temp.conta(oc_pequena, 1)) AS r FROM _fx;
SELECT is((SELECT r ->> 'emitido' FROM v_sem_alcada), 'false', 'somado o que já saiu, passa do teto: não publica pagamento');
SELECT is((SELECT r ->> 'motivo' FROM v_sem_alcada), 'sem_aprovacao_na_alcada', 'e diz por quê');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'pagamento.efetuado' AND o.ids ->> 'supply_pedido_compra_id' = oc_pequena::text), 0,
          'e o Supply não recebe aviso de pagamento barrado pela alçada');
SELECT is((SELECT pagamento_efetuado_evento_id FROM public.asaas_transfers t WHERE t.conta_pagar_id = (SELECT pg_temp.conta(oc_pequena, 1) FROM _fx)), NULL::uuid,
          'e a transferência fica sem evento de pagamento');

-- 5. Triagem aprovada libera o saldo ---------------------------------------------------------------
SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada', oc, jsonb_build_object('compra', jsonb_build_object('id', oc), 'liberacao', 'total', 'quantidade_aprovada', 100)), 'triagem aprovada recebida') FROM _fx;
SELECT is((SELECT liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc AND parcela = 2),
          'liberada', 'saldo liberado');

-- 6. Faixa do analista, do começo ao fim -------------------------------------------------------------
-- Dia próprio de cada ordem anterior: o cenário conta só o que ele mesmo fez sair.
-- O que saiu entra como saída registrada (o PIX do cenário 3 não é visto pela regra de alçada).
SELECT pg_temp.separar_conta(oc, (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) FROM _fx;
SELECT pg_temp.separar_conta(oc_pequena, (now() AT TIME ZONE 'America/Sao_Paulo')::date) FROM _fx;
SELECT pg_temp.mudar_dia((SELECT conta FROM v_irma), (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1) FROM _fx;
INSERT INTO public.movimentacoes (empresa_id, conta_pagar_id, data_movimentacao, valor, tipo, descricao)
SELECT empresa, conta, (now() AT TIME ZONE 'America/Sao_Paulo')::date - 2, 4000, 'saida', '_t irma saiu'
  FROM _fx, v_irma WHERE false;
-- Ordem própria: duas ordens do mesmo fornecedor no mesmo dia publicam o MESMO aviso
-- (a chave da parcela usa o número que o Supply manda). Isso é assunto próprio.
SELECT pg_temp.receber(ev_pequena2, 'pagamento.solicitado', oc_pequena2, pg_temp.pedido(oc_pequena2, '_t-OC-5', 900, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_pequena2 || ':1', 'pagamento_id', pag4, 'percentual', 100, 'valor', 900, 'gatilho', 'entrada', 'vencimento', (now() AT TIME ZONE 'America/Sao_Paulo')::date + 10)))) FROM _fx;
-- O que já saiu entra uma vez só: 4.400 de ontem (4.000 da ordem irmã + 400 da parcela paga no cenário 3),
-- mais o total da ordem nova (900) = 5.300. A dupla contagem do defeito somava a parcela paga de novo
-- (pelo valor cheio da conta, 4.000) e dava 8.400, recusando o analista sem nada errado ter acontecido.
CREATE TEMP TABLE v_saiu6 AS SELECT sum(q.valor) AS v FROM private.contas_que_somam(
    (SELECT pg_temp.conta(oc_pequena2, 1) FROM _fx), (now() AT TIME ZONE 'America/Sao_Paulo')::date) q
  WHERE q.no_dia AND q.conta_pagar_id <> (SELECT pg_temp.conta(oc_pequena2, 1) FROM _fx);
SELECT is((SELECT v FROM v_saiu6), 4400::numeric, 'o que sai hoje para o fornecedor soma 4.400, uma vez cada');
CREATE TEMP TABLE v_alcada6 AS SELECT private.valor_para_alcada(pg_temp.conta(oc_pequena2, 1), 500) AS v FROM _fx;
SELECT is((SELECT v FROM v_alcada6), 5300::numeric, 'alçada de 5.300: o que saiu ontem mais a ordem nova');
SELECT is(pg_temp.aprovar(pg_temp.conta(oc_pequena2, 1), analista), 'aprovado', 'R$ 5.300 no dia: analista aprova') FROM _fx;
-- O PIX sai pelo valor da conta (4.000 de uma parcela de 4.000): o total de 8.000 da ordem, como na saída.
CREATE TEMP TABLE v_res6 AS SELECT pg_temp.reservar(pg_temp.conta(oc_pequena2, 1), 900, '_t3') AS r FROM _fx;
SELECT is((SELECT r ->> 'liberado' FROM v_res6), 'true', 'PIX reservado') FROM _fx;
SELECT is((SELECT r ->> 'codigo' FROM v_res6), NULL, 'sem recusa') FROM _fx;

-- 7. Mesmo fornecedor pago por outra empresa do grupo ------------------------------------------------------
SELECT pg_temp.receber(ev_outra, 'pagamento.solicitado', oc_outra, pg_temp.pedido(oc_outra, '_t-OC-3', 100, jsonb_build_array(
  jsonb_build_object('parcela', 1, 'idempotency_key', oc_outra || ':1', 'percentual', 100, 'valor', 100, 'gatilho', 'entrada', 'vencimento', DATE '2031-04-10')),
  '11222333000181')) FROM _fx;
SELECT is((SELECT erro FROM public.evento_inbox_erros e, _fx WHERE e.evento_id = ev_outra), NULL, 'segundo pagador não é recusado por fornecedor repetido');
SELECT is((SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = (SELECT pg_temp.conta(oc_outra, 1) FROM _fx)), (SELECT empresa2 FROM _fx),
          'e a conta nasce na empresa certa');

SELECT * FROM finish();
ROLLBACK;
