-- ============================================================
-- pgTAP: RB-009 — pagamento.solicitado do Supply vira contas a pagar
-- (migrations 20261214100000_promo_eventos.sql e
--  20261214100100_recebe_pagamento_solicitado.sql)
-- ------------------------------------------------------------
-- O evento é montado com as MESMAS chaves de
-- `registrar_pedido_pagamento` do Supply (PR Supply #865) e entra pelo
-- `eventos_receber` do kit — o que a edge `eventos-inbox` chama depois de
-- conferir a assinatura.
--
-- Tudo roda dentro de BEGIN/ROLLBACK.
--   psql "$DATABASE_URL" -f supabase/tests/sql/pagamento_solicitado_supply.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(43);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS empresa,
  '12345678000199'::text AS cnpj_emp,
  gen_random_uuid() AS forn,
  gen_random_uuid() AS oc1,
  gen_random_uuid() AS oc2,
  gen_random_uuid() AS oc3,
  gen_random_uuid() AS oc4,
  gen_random_uuid() AS ev1,
  gen_random_uuid() AS ev1b,
  gen_random_uuid() AS ev2,
  gen_random_uuid() AS ev3,
  gen_random_uuid() AS ev4,
  gen_random_uuid() AS ev_triagem,
  gen_random_uuid() AS ev_receb,
  gen_random_uuid() AS solicitante,
  gen_random_uuid() AS dono,
  gen_random_uuid() AS dono2;
GRANT SELECT ON _fx TO anon, authenticated;

-- Em producao `empresas` nao tem chave estrangeira; no cluster do replay
-- (scripts/db/replay-migrations.sh) `empresas_user_id_fkey` aponta para
-- auth.users. So (id, email): as colunas que existem nos dois.
INSERT INTO auth.users (id, email)
SELECT dono, dono::text || '@teste.invalid' FROM _fx
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, dono, '_t Promo Brindes', cnpj_emp FROM _fx;
-- CNPJ formatado como está em produção.
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT forn, '_t Fabrica de Canecas', '11.222.333/0001-81', empresa FROM _fx;

-- Envelope do Supply (mesmas chaves de registrar_pedido_pagamento, PR #865).
CREATE FUNCTION pg_temp.evento_supply(
  p_oc uuid, p_numero text, p_total numeric, p_cnpj_forn text, p_razao text,
  p_cnpj_emp text, p_parcelas jsonb, p_banco text DEFAULT 'inter'
) RETURNS jsonb LANGUAGE sql AS $fn$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'fornecedor_id', gen_random_uuid(),
                                     'cnpj', p_cnpj_forn, 'razao_social', p_razao),
    'empresa_pagadora', jsonb_build_object('tenant_id', gen_random_uuid(), 'cnpj', p_cnpj_emp,
                                           'razao_social', 'Promo', 'empresa_codigo', 'PB'),
    'banco_pagador', p_banco,
    'centro_custo', NULL,
    'prioridade', 'diaria',
    'forma_pagamento', 'pix',
    'solicitante_id', (SELECT solicitante FROM _fx),
    'parcelas', p_parcelas)
$fn$;

CREATE FUNCTION pg_temp.parcela(p_oc uuid, p_n int, p_pct numeric, p_valor numeric, p_gatilho text)
RETURNS jsonb LANGUAGE sql AS $fn$
  SELECT jsonb_build_object('parcela', p_n, 'idempotency_key', p_oc::text || ':' || p_n,
    'pagamento_id', gen_random_uuid(), 'numero', 'PAG-' || p_n, 'percentual', p_pct,
    'valor', p_valor, 'gatilho', p_gatilho, 'vencimento', CURRENT_DATE + 30)
$fn$;

CREATE FUNCTION pg_temp.receber(p_ev uuid, p_tipo text, p_dados jsonb, p_origem text DEFAULT 'promo_supply')
RETURNS boolean LANGUAGE plpgsql AS $fn$
-- Pela API, com o papel do servidor, como a função eventos-inbox.
DECLARE v boolean; v_uid text := current_setting('request.jwt.claim.sub', true); v_papel text := current_setting('request.jwt.claim.role', true); v_claims text := current_setting('request.jwt.claims', true);
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', 'service_role', true), set_config('request.jwt.claims', '{"role": "service_role"}', true);
  SET LOCAL ROLE service_role;
  -- `ids` como o produtor do Supply realmente manda: o id universal da compra
  -- (Promo_Supply_V2/supabase/migrations/
  --  20261207010000_supply_pede_pagamento_ao_finance.sql:334). Antes ia
  -- '{}'::jsonb, e o teste provava o caminho com um envelope que o produtor
  -- nunca produz.
  v := public.eventos_receber(p_ev, p_tipo, p_origem, now(),
    CASE WHEN p_dados #>> '{compra,id}' IS NULL THEN '{}'::jsonb
         ELSE jsonb_build_object('supply_pedido_compra_id', p_dados #>> '{compra,id}') END,
    p_dados);
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_uid, ''), true), set_config('request.jwt.claim.role', COALESCE(v_papel, ''), true), set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
  RETURN v;
END
$fn$;

-- ---------------------------------------------------------------------------
-- 1. OC fabricada R$ 1.000,01: entrada 50% + saldo após triagem
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev1, 'pagamento.solicitado', pg_temp.evento_supply(
  oc1, 'OC-0001', 1000.01, '11222333000181', '_t Fabrica de Canecas', cnpj_emp,
  jsonb_build_array(pg_temp.parcela(oc1, 1, 50, 500.01, 'entrada'),
                    pg_temp.parcela(oc1, 2, 50, 500.00, 'triagem_aprovada')))), 'evento novo é recebido')
FROM _fx;

SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text),
  2, 'o evento vira 2 contas a pagar (uma por parcela)');
SELECT is((SELECT array_agg(c.valor ORDER BY c.parcela_atual) FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text),
  ARRAY[500.01, 500.00]::numeric[], 'valores das parcelas');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.fornecedor_id = forn AND c.empresa_id = empresa),
  2, 'ligadas ao fornecedor (CNPJ formatado no cadastro) e à empresa pagadora');
SELECT is((SELECT array_agg(p.liberacao_status ORDER BY p.parcela) FROM public.pagamento_solicitado_parcelas p, _fx
            WHERE p.supply_pedido_compra_id = oc1),
  ARRAY['liberada', 'aguardando_gatilho'], 'entrada liberada; saldo do fabricado aguardando a triagem');
SELECT ok((SELECT 'aguardando_triagem_aprovada' = ANY (c.tags) FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.parcela_atual = 2),
  'parcela de saldo aparece "aguardando triagem"');
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas p, _fx
            WHERE p.supply_pedido_compra_id = oc1 AND p.solicitante_id = solicitante),
  2, 'solicitante do Supply guardado (quem pede não aprova)');
SELECT is((SELECT c.metadata ->> 'solicitante_supply_id' FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.parcela_atual = 1),
  (SELECT solicitante::text FROM _fx), 'solicitante também no metadata da conta');
SELECT is((SELECT p.parcela_chave FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc1 AND p.parcela = 2),
  (SELECT oc1::text || ':2' FROM _fx), 'chave da parcela do Supply (<oc>:<n>)');
SELECT ok((SELECT processado_em IS NOT NULL FROM public.evento_inbox, _fx WHERE evento_id = ev1), 'evento marcado como processado');
-- O id universal do envelope fica gravado: junto com os testes 2 a 4 (que
-- acham a conta pelo mesmo valor em metadata), isto prende produtor e
-- processador no mesmo id.
SELECT is((SELECT i.ids ->> 'supply_pedido_compra_id' FROM public.evento_inbox i, _fx WHERE i.evento_id = ev1),
  (SELECT oc1::text FROM _fx), 'ids do envelope guardados com o id universal da compra');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'conta_pagar.criada' AND o.ids ->> 'supply_pedido_compra_id' = oc1::text),
  2, 'gancho do RB-024: conta_pagar.criada por parcela na outbox');

-- ---------------------------------------------------------------------------
-- 2. Reenvio: mesmo evento e outro evento da mesma OC não criam a 3ª conta
-- ---------------------------------------------------------------------------
SELECT ok(NOT pg_temp.receber(ev1, 'pagamento.solicitado', '{}'::jsonb), 'mesmo evento_id: repetido') FROM _fx;
SELECT ok(pg_temp.receber(ev1b, 'pagamento.solicitado', pg_temp.evento_supply(
  oc1, 'OC-0001', 1000.01, '11222333000181', '_t Fabrica de Canecas', cnpj_emp,
  jsonb_build_array(pg_temp.parcela(oc1, 1, 50, 500.01, 'entrada'),
                    pg_temp.parcela(oc1, 2, 50, 500.00, 'triagem_aprovada')))), 'Supply reenviando a mesma OC com outro evento_id')
FROM _fx;
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text),
  2, 'reenviar não cria a 3ª conta');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'conta_pagar.criada' AND o.ids ->> 'supply_pedido_compra_id' = oc1::text),
  2, 'nem publica o gancho de novo');

-- ---------------------------------------------------------------------------
-- 3. Trava: saldo do fabricado não vira "pago" antes da triagem aprovada
-- ---------------------------------------------------------------------------
SELECT throws_ok(
  format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE metadata ->> ''supply_pedido_compra_id'' = %L AND parcela_atual = 2',
         (SELECT oc1 FROM _fx)),
  '42501', NULL, 'pagar a parcela aguardando triagem é recusado (até para service_role)');
SELECT lives_ok(
  format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE metadata ->> ''supply_pedido_compra_id'' = %L AND parcela_atual = 1',
         (SELECT oc1 FROM _fx)),
  'a entrada (liberada) pode ser paga');

SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada', jsonb_build_object('compra', jsonb_build_object('id', oc1), 'liberacao', 'total', 'quantidade_aprovada', 100), 'estoki'),
  'triagem.aprovada recebida') FROM _fx;
SELECT is((SELECT p.liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc1 AND p.parcela = 2),
  'liberada', 'triagem.aprovada libera o saldo (DD-48)');
SELECT ok((SELECT NOT ('aguardando_triagem_aprovada' = ANY (c.tags)) FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.parcela_atual = 2), 'marca "aguardando" sai da conta');
SELECT lives_ok(
  format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE metadata ->> ''supply_pedido_compra_id'' = %L AND parcela_atual = 2',
         (SELECT oc1 FROM _fx)),
  'depois da triagem o saldo pode ser pago');
SELECT is((SELECT count(*)::int FROM public.outbox o, _fx WHERE o.tipo = 'conta_pagar.liberada' AND o.ids ->> 'supply_pedido_compra_id' = oc1::text),
  1, 'conta_pagar.liberada publicada');

-- ---------------------------------------------------------------------------
-- 4. Crédito do fornecedor abatido (B7)
-- ---------------------------------------------------------------------------
INSERT INTO public.fornecedor_creditos (empresa_id, fornecedor_id, origem, referencia, valor, saldo)
SELECT empresa, forn, 'devolucao', '_t devolucao 1', 600, 600 FROM _fx;

SELECT ok(pg_temp.receber(ev2, 'pagamento.solicitado', pg_temp.evento_supply(
  oc2, 'OC-0002', 1000, '11222333000181', '_t Fabrica de Canecas', cnpj_emp,
  jsonb_build_array(pg_temp.parcela(oc2, 1, 50, 500, 'entrada'),
                    pg_temp.parcela(oc2, 2, 50, 500, 'triagem_aprovada')))), 'OC com crédito disponível')
FROM _fx;
SELECT is((SELECT array_agg(c.valor ORDER BY c.parcela_atual) FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc2::text),
  ARRAY[0, 400]::numeric[], 'R$ 600 de crédito: 1ª parcela zerada, 2ª cai para R$ 400');
SELECT is((SELECT c.status::text || '/' || c.forma_pagamento FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc2::text AND c.parcela_atual = 1),
  'pago/credito_fornecedor', 'parcela coberta pelo crédito fica quitada pelo crédito');
SELECT is((SELECT c.status::text FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc2::text AND c.parcela_atual = 2),
  'pendente', 'o restante segue a pagar');
SELECT is((SELECT saldo::text || '/' || status FROM public.fornecedor_creditos, _fx WHERE fornecedor_id = forn),
  '0.00/esgotado', 'crédito consumido e esgotado');
SELECT is((SELECT sum(u.valor) FROM public.fornecedor_credito_usos u JOIN public.contas_pagar c ON c.id = u.conta_pagar_id, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc2::text),
  600::numeric, 'usos do crédito registrados por conta');
SELECT is((SELECT sum(credito_abatido) FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc2),
  600::numeric, 'abatimento registrado na parcela');

-- ---------------------------------------------------------------------------
-- 5. Dados incompletos: evento guardado, erro registrado, nenhuma conta
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev3, 'pagamento.solicitado', pg_temp.evento_supply(
  oc3, 'OC-0003', 300, '99888777000166', '_t Gravadora Nova', '00999888000177',
  jsonb_build_array(pg_temp.parcela(oc3, 1, 100, 300, 'recebimento_conferido')), NULL)),
  'evento com empresa pagadora desconhecida é recebido (200), não processado') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.metadata ->> 'supply_pedido_compra_id' = oc3::text),
  0, 'empresa pagadora desconhecida não cria conta (nada de empresa padrão)');
SELECT matches((SELECT erro FROM public.evento_inbox_erros, _fx WHERE evento_id = ev3),
  'empresa pagadora', 'motivo registrado em evento_inbox_erros');

-- Corrigido o cadastro, reprocessa; o recebimento conferido que chegou ANTES
-- já libera a parcela do liso na criação.
SELECT ok(pg_temp.receber(ev_receb, 'recebimento.conferido', jsonb_build_object('compra', jsonb_build_object('id', oc3), 'com_divergencia', false, 'quantidade_recebida', 100), 'promo_supply'),
  'recebimento.conferido chega antes da conta existir') FROM _fx;
INSERT INTO auth.users (id, email)
SELECT dono2, dono2::text || '@teste.invalid' FROM _fx ON CONFLICT (id) DO NOTHING;
INSERT INTO public.empresas (user_id, razao_social, cnpj)
SELECT dono2, '_t Promo 2', '00999888000177' FROM _fx;
SELECT ok(public.reprocessar_evento_recebido(ev3), 'reprocessa depois do cadastro') FROM _fx;
SELECT is((SELECT p.liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc3),
  'liberada', 'liso nasce liberado: o recebimento conferido já tinha chegado');
SELECT ok((SELECT resolvido_em IS NOT NULL FROM public.evento_inbox_erros, _fx WHERE evento_id = ev3), 'erro marcado como resolvido');
SELECT ok((SELECT pendencias @> ARRAY['fornecedor_cadastrado_pelo_pedido', 'banco_pagador_ausente', 'chave_pix_validada_ausente']
             FROM public.pagamento_solicitado_parcelas p, _fx WHERE p.supply_pedido_compra_id = oc3),
  'fornecedor novo cadastrado; banco e chave PIX validada viram pendência');

SELECT ok(pg_temp.receber(ev4, 'pagamento.solicitado', pg_temp.evento_supply(
  oc4, 'OC-0004', 1000, '11222333000181', '_t Fabrica de Canecas', cnpj_emp,
  jsonb_build_array(pg_temp.parcela(oc4, 1, 50, 500, 'entrada'),
                    pg_temp.parcela(oc4, 2, 40, 400, 'triagem_aprovada')))), 'evento com parcelas que não somam o total')
FROM _fx;
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.metadata ->> 'supply_pedido_compra_id' = oc4::text),
  0, 'soma das parcelas diferente do total recusa o evento inteiro');

-- ---------------------------------------------------------------------------
-- 6. Privilégios
-- ---------------------------------------------------------------------------
SELECT ok(NOT has_table_privilege('authenticated', 'public.pagamento_solicitado_parcelas', 'INSERT')
          AND NOT has_table_privilege('authenticated', 'public.pagamento_solicitado_parcelas', 'UPDATE'),
  'app não grava parcela (só a função)');
SELECT ok(NOT has_function_privilege('authenticated', 'public.reprocessar_evento_recebido(uuid)', 'EXECUTE')
          AND NOT has_function_privilege('anon', 'public.reprocessar_evento_recebido(uuid)', 'EXECUTE'),
  'reprocessar é só do service_role');

SET LOCAL ROLE authenticated;
SELECT FROM set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas), 0,
  'usuário sem acesso à empresa não vê parcelas (RLS)');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
