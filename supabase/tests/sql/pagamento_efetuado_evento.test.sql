-- ============================================================
-- pgTAP: RB-012 — evento `pagamento.efetuado` com o comprovante
-- (migration 20261215110000_pagamento_efetuado_evento.sql)
-- ------------------------------------------------------------
-- Tudo roda dentro de BEGIN/ROLLBACK, em Postgres descartável (nunca produção):
--   psql "$DATABASE_URL" -f supabase/tests/sql/pagamento_efetuado_evento.test.sql
--
-- Pressupõe `asaas_transfers` (com conta_pagar_id), as migrations do kit de eventos
-- (RB-004) e do RB-009 (parcelas do Supply) já aplicadas.
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(30);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS usuario,
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS fornecedor,
  gen_random_uuid() AS c_ok,        -- parcela do Supply paga por PIX
  gen_random_uuid() AS c_pend,      -- transferência ainda PENDING
  gen_random_uuid() AS c_avulsa,    -- conta que não veio do Supply
  gen_random_uuid() AS c_dupla,     -- duas transferências DONE para a mesma parcela
  gen_random_uuid() AS t_ok,
  gen_random_uuid() AS t_pend,
  gen_random_uuid() AS t_avulsa,
  gen_random_uuid() AS t_dupla1,
  gen_random_uuid() AS t_dupla2,
  gen_random_uuid() AS ev1, gen_random_uuid() AS ev2, gen_random_uuid() AS ev3,
  gen_random_uuid() AS oc1, gen_random_uuid() AS oc2, gen_random_uuid() AS oc3,
  gen_random_uuid() AS pgto1;

INSERT INTO auth.users (id, email) SELECT usuario, usuario::text || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, usuario, '_t Promo', '12345678000199' FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT fornecedor, '_t Fabrica', '11.222.333/0001-81', empresa FROM _fx;

-- numero_documento distinto: o gatilho trg_validar_duplicidade_pagamento recusa
-- quatro contas com o mesmo fornecedor, valor e vencimento.
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
SELECT c, '_t ' || n, 1000, DATE '2031-01-10', 'pendente', empresa, fornecedor, usuario, 'DOC-' || n
FROM _fx, LATERAL (VALUES (c_ok, 'ok'), (c_pend, 'pend'), (c_avulsa, 'avulsa'), (c_dupla, 'dupla')) v(c, n);

INSERT INTO public.evento_inbox (evento_id, tipo, origem) SELECT ev1, 'teste.nada', 'supply' FROM _fx;
INSERT INTO public.evento_inbox (evento_id, tipo, origem) SELECT ev2, 'teste.nada', 'supply' FROM _fx;
INSERT INTO public.evento_inbox (evento_id, tipo, origem) SELECT ev3, 'teste.nada', 'supply' FROM _fx;

INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, compra_numero, parcela, total_parcelas, parcela_chave,
   supply_pagamento_id, gatilho, liberacao_status, liberada_em, valor_solicitado, conta_pagar_id,
   empresa_id, fornecedor_id)
SELECT ev1, 'supply', oc1, 'OC-2026-0001', 2, 3, oc1 || ':2', pgto1, 'entrada', 'liberada', now(),
       1000, c_ok, empresa, fornecedor FROM _fx;
INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, gatilho,
   liberacao_status, liberada_em, valor_solicitado, conta_pagar_id, empresa_id, fornecedor_id)
SELECT ev2, 'supply', oc2, 1, 1, oc2 || ':1', 'entrada', 'liberada', now(), 1000, c_pend, empresa, fornecedor FROM _fx;
INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, gatilho,
   liberacao_status, liberada_em, valor_solicitado, conta_pagar_id, empresa_id, fornecedor_id)
SELECT ev3, 'supply', oc3, 1, 1, oc3 || ':1', 'entrada', 'liberada', now(), 1000, c_dupla, empresa, fornecedor FROM _fx;

INSERT INTO public.asaas_transfers (id, empresa_id, asaas_id, valor, chave_pix, tipo_chave, status,
                                    idempotency_key, conta_pagar_id, fornecedor_id)
SELECT t, empresa, 'tra_' || n, 987.65, 'chave', 'CNPJ', st, 'idem-' || t, c, fornecedor
FROM _fx, LATERAL (VALUES
  (t_ok, 'ok', 'DONE', c_ok), (t_pend, 'pend', 'PENDING', c_pend), (t_avulsa, 'avulsa', 'DONE', c_avulsa),
  (t_dupla1, 'dupla1', 'DONE', c_dupla), (t_dupla2, 'dupla2', 'DONE', c_dupla)) v(t, n, st, c);

-- Destino do Supply de teste: só para provar que a entrega fica enfileirada para ele.
INSERT INTO public.evento_destinos (nome, url, segredo_env, tipos)
VALUES ('supply_teste_rb012', 'https://exemplo.invalido/eventos-inbox', 'PROMO_EVENTOS_SUPPLY_TESTE', ARRAY['pagamento.efetuado']);

-- A função é só do servidor e checa auth.role(), que lê
-- request.jwt.claim.role. No replay essa variável nasce vazia e auth.role()
-- devolve 'authenticated' (não NULL), então o COALESCE da função nunca chega
-- em 'service_role': quem chama no papel de servidor precisa declarar isso.
CREATE FUNCTION pg_temp.registra(p_t uuid, p_sha text DEFAULT repeat('a', 64), p_expira interval DEFAULT interval '7 days',
                                 p_mime text DEFAULT 'application/pdf')
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  SELECT public.registrar_comprovante_pagamento_pix(p_t, 'emp/pagamentos/x/' || p_t || '.pdf', p_mime, 4096,
           p_sha, 'https://exemplo.invalido/assinado?token=abc', now() + p_expira, DATE '2031-01-09') INTO v;
  PERFORM set_config('request.jwt.claim.role', '', true);
  RETURN v;
END $$;

-- 1. Sem confirmação do banco não há evento ---------------------------------------------------
SELECT throws_ok(
  $$ SELECT pg_temp.registra((SELECT t_pend FROM _fx)) $$, '23514',
  'Pagamento só é efetuado com a transferência confirmada pelo banco (status atual: PENDING)',
  'transferência PENDING: recusa, o evento não anuncia pagamento não confirmado');
SELECT is((SELECT count(*)::int FROM public.outbox WHERE tipo = 'pagamento.efetuado'), 0,
          'nada foi para a outbox');

-- 2. Comprovante incompleto é recusado ----------------------------------------------------------
SELECT throws_ok($$ SELECT pg_temp.registra((SELECT t_ok FROM _fx), 'curto') $$, '22023', NULL,
                 'SHA-256 inválido recusa');
SELECT throws_ok($$ SELECT pg_temp.registra((SELECT t_ok FROM _fx), repeat('a', 64), interval '-1 minute') $$,
                 '22023', NULL, 'link já vencido recusa');
SELECT throws_ok($$ SELECT pg_temp.registra((SELECT t_ok FROM _fx), repeat('a', 64), interval '1 day', 'text/html') $$,
                 '22023', NULL, 'HTML não é comprovante (só PDF/PNG/JPEG)');
SELECT throws_ok($$ SELECT pg_temp.registra(gen_random_uuid()) $$, 'P0002', NULL, 'transferência inexistente recusa');

-- 3. Transferência confirmada de parcela do Supply emite UM evento --------------------------------
SELECT is((SELECT (pg_temp.registra((SELECT t_ok FROM _fx)) ->> 'emitido')::boolean), true,
          'DONE + comprovante de parcela do Supply: emitido');
SELECT is((SELECT count(*)::int FROM public.outbox WHERE tipo = 'pagamento.efetuado'), 1, 'um evento na outbox');
SELECT is((SELECT origem FROM public.outbox WHERE tipo = 'pagamento.efetuado'), 'finance', 'origem = finance');
SELECT is((SELECT ids ->> 'supply_pedido_compra_id' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          (SELECT oc1::text FROM _fx), 'ids.supply_pedido_compra_id = pedido de compra do Supply');
-- Contrato v1: supply_pagamento_id e finance_transferencia_id não têm campo em
-- `ids` (conjunto fechado) e viajam em `dados`. A migration 20261216120000 fez
-- essa troca; o teste é que ficou no formato anterior.
SELECT is((SELECT dados ->> 'supply_pagamento_id' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          (SELECT pgto1::text FROM _fx), 'dados.supply_pagamento_id = pagamento do pedido, quando o Supply mandou');
SELECT is((SELECT ids ->> 'finance_titulo_id' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          (SELECT c_ok::text FROM _fx), 'ids.finance_titulo_id');
SELECT is((SELECT dados ->> 'finance_transferencia_id' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          (SELECT t_ok::text FROM _fx), 'dados.finance_transferencia_id');
SELECT is((SELECT (dados ->> 'parcela') || '/' || (dados ->> 'total_parcelas') FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          '2/3', 'dados.parcela e total_parcelas');
SELECT is((SELECT (dados ->> 'valor')::numeric FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          987.65, 'dados.valor = valor efetivamente transferido');
SELECT is((SELECT dados ->> 'data_pagamento' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          '2031-01-09', 'dados.data_pagamento');
SELECT is((SELECT dados ->> 'compra_numero' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          'OC-2026-0001', 'dados.compra_numero');
SELECT is((SELECT dados #>> '{comprovante_arquivo,sha256}' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          repeat('a', 64), 'dados.comprovante_arquivo.sha256');
SELECT is((SELECT dados #>> '{comprovante_arquivo,caminho}' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          'emp/pagamentos/x/' || (SELECT t_ok FROM _fx) || '.pdf', 'dados.comprovante_arquivo.caminho');
-- `dados.comprovante` é o link assinado (string), como o contrato v1 pede.
SELECT ok((SELECT dados ->> 'comprovante' FROM public.outbox WHERE tipo = 'pagamento.efetuado') IS NOT NULL,
          'dados.comprovante é o link assinado');
SELECT ok((SELECT dados #>> '{comprovante_arquivo,url_assinada}' FROM public.outbox WHERE tipo = 'pagamento.efetuado') IS NOT NULL,
          'dados.comprovante_arquivo.url_assinada presente');
SELECT is((SELECT dados ->> 'idempotency_key' FROM public.outbox WHERE tipo = 'pagamento.efetuado'),
          'pagamento.efetuado:' || (SELECT oc1 FROM _fx) || ':2', 'idempotency_key = chave da parcela');
SELECT is((SELECT count(*)::int FROM public.outbox_entregas e JOIN public.outbox o USING (evento_id)
            WHERE o.tipo = 'pagamento.efetuado' AND e.destino = 'supply_teste_rb012' AND e.status = 'pendente'), 1,
          'entrega enfileirada para o destino do Supply de teste');

-- 4. Reprocessar não duplica ----------------------------------------------------------------------
SELECT is((SELECT pg_temp.registra((SELECT t_ok FROM _fx), repeat('b', 64)) ->> 'motivo'), 'ja_emitido',
          'mesma transferência de novo: ja_emitido');
SELECT is((SELECT count(*)::int FROM public.outbox WHERE tipo = 'pagamento.efetuado'), 1,
          'continua um evento só');
SELECT is((SELECT comprovante_sha256 FROM public.asaas_transfers WHERE id = (SELECT t_ok FROM _fx)),
          repeat('a', 64), 'o primeiro comprovante guardado vale (reprocessar não troca o arquivo)');

-- 5. Quem não é parcela do Supply não gera evento ---------------------------------------------------
SELECT is((SELECT pg_temp.registra((SELECT t_avulsa FROM _fx)) ->> 'motivo'), 'sem_pedido_supply',
          'conta que não veio do Supply: sem evento');

-- 6. Duas transferências para a mesma parcela: só a primeira anuncia ----------------------------------
SELECT is((SELECT (pg_temp.registra((SELECT t_dupla1 FROM _fx)) ->> 'emitido')::boolean), true, '1ª transferência da parcela anuncia');
SELECT is((SELECT pg_temp.registra((SELECT t_dupla2 FROM _fx)) ->> 'motivo'), 'parcela_ja_anunciada',
          '2ª transferência da mesma parcela não anuncia de novo');

-- 7. Só o servidor chama ------------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ SELECT pg_temp.registra((SELECT t_ok FROM _fx)) $$, '42501', NULL,
                 'usuário autenticado não executa a RPC (permission denied)');
RESET ROLE;

SELECT * FROM finish();

ROLLBACK;
