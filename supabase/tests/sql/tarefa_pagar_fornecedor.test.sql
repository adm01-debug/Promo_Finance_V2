-- ============================================================
-- pgTAP: RB-024 · R-01 — "Pagar fornecedor" do pedido do Supply até o pagamento
-- (migration 20261225025500_tarefa_pagar_fornecedor.sql)
-- ------------------------------------------------------------
-- O caminho inteiro, com o envelope que o Supply manda de verdade
-- (`registrar_pedido_pagamento`), entrando por `eventos_receber` (o que a edge
-- `eventos-inbox` chama depois de conferir a assinatura):
--   pagamento.solicitado -> conta a pagar por parcela -> tarefa por parcela no
--   quadro Contas a Pagar -> parcela liberada move o cartão -> PIX confirmado
--   com comprovante (pagamento.efetuado) fecha a tarefa.
--
-- Tudo roda dentro de BEGIN/ROLLBACK, em Postgres descartável (nunca produção):
--   psql "$DATABASE_URL" -f supabase/tests/sql/tarefa_pagar_fornecedor.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(41);

-- No cluster do replay (scripts/db/replay-migrations.sh)
-- `configuracoes_duplicidade.campos_validacao` nasce text[]; em produção é jsonb,
-- e a função de duplicidade (20261222110000) foi escrita para o jsonb. Sem
-- alinhar, todo INSERT em contas_pagar cai com "jsonb_typeof(text[])" e o teste
-- mediria o cluster, não a regra. Vale só nesta transação.
DO $alinha$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'configuracoes_duplicidade'
         AND column_name = 'campos_validacao') = 'ARRAY' THEN
    ALTER TABLE public.configuracoes_duplicidade
      ALTER COLUMN campos_validacao DROP DEFAULT,
      ALTER COLUMN campos_validacao TYPE jsonb USING to_jsonb(campos_validacao);
  END IF;
END
$alinha$;

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS empresa,
  '12345678000199'::text AS cnpj_emp,
  gen_random_uuid() AS forn_a,      -- OC pequena em 2 parcelas
  gen_random_uuid() AS forn_b,      -- OC acima de R$ 5.000
  gen_random_uuid() AS forn_c,      -- duas OCs no mesmo dia
  gen_random_uuid() AS forn_d,      -- papel sem ocupante
  gen_random_uuid() AS forn_e,      -- crédito cobre a parcela
  gen_random_uuid() AS forn_f,      -- motor de tarefas falhando
  gen_random_uuid() AS oc1, gen_random_uuid() AS oc2, gen_random_uuid() AS oc3,
  gen_random_uuid() AS oc4, gen_random_uuid() AS oc5, gen_random_uuid() AS oc6,
  gen_random_uuid() AS oc7,
  gen_random_uuid() AS ev1, gen_random_uuid() AS ev1b, gen_random_uuid() AS ev2,
  gen_random_uuid() AS ev3, gen_random_uuid() AS ev4, gen_random_uuid() AS ev5,
  gen_random_uuid() AS ev6, gen_random_uuid() AS ev7, gen_random_uuid() AS ev_triagem,
  gen_random_uuid() AS transferencia,
  gen_random_uuid() AS solicitante,
  gen_random_uuid() AS dono,
  gen_random_uuid() AS analista,
  gen_random_uuid() AS diretora;
GRANT SELECT ON _fx TO anon, authenticated;

INSERT INTO auth.users (id, email)
SELECT dono, dono::text || '@teste.invalid' FROM _fx
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, dono, '_t Promo Brindes', cnpj_emp FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT f, n, c, empresa
  FROM _fx, LATERAL (VALUES
    (forn_a, '_t Fabrica de Canecas', '11.222.333/0001-81'),
    (forn_b, '_t Tecelagem Sul',      '22.333.444/0001-81'),
    (forn_c, '_t Grafica Centro',     '33.444.555/0001-81'),
    (forn_d, '_t Metalurgica Norte',  '44.555.666/0001-81'),
    (forn_e, '_t Plasticos Leste',    '55.666.777/0001-81'),
    (forn_f, '_t Vidros Oeste',       '66.777.888/0001-81')) v(f, n, c);

-- Quem ocupa os dois papéis da alçada (DD-141). Só existem estes dois nesta
-- transação: o que estivesse no banco sai de cena para o teste não depender dele.
UPDATE public.acesso_papeis SET ativo = false
 WHERE papel IN ('analista_financeiro', 'diretora_financeira');
UPDATE public.acesso_usuario SET cargo_id = NULL
 WHERE cargo_id IN ('analista_financeiro', 'diretora_financeira');
INSERT INTO public.acesso_usuario (colaborador_id, email, departamento_id)
SELECT c, c::text || '@teste.invalid', q.time_id
  FROM _fx, LATERAL (VALUES (analista), (diretora)) v(c),
       public.tarefa_quadros q
 WHERE q.sistema = 'finance' AND q.slug = 'contas-a-pagar';
INSERT INTO public.acesso_papeis (colaborador_id, sistema, papel)
SELECT analista, 'finance', 'analista_financeiro' FROM _fx
UNION ALL
SELECT diretora, 'finance', 'diretora_financeira' FROM _fx;

-- Envelope do Supply (mesmas chaves de registrar_pedido_pagamento).
CREATE FUNCTION pg_temp.evento_supply(
  p_oc uuid, p_numero text, p_total numeric, p_cnpj_forn text, p_razao text, p_parcelas jsonb
) RETURNS jsonb LANGUAGE sql AS $fn$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', p_total, 'moeda', 'BRL', 'quantidade_total', 100),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'fornecedor_id', gen_random_uuid(),
                                     'cnpj', p_cnpj_forn, 'razao_social', p_razao),
    'empresa_pagadora', jsonb_build_object('tenant_id', gen_random_uuid(), 'cnpj', (SELECT cnpj_emp FROM _fx),
                                           'razao_social', 'Promo', 'empresa_codigo', 'PB'),
    'banco_pagador', 'inter',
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
  v := public.eventos_receber(p_ev, p_tipo, p_origem, now(),
    CASE WHEN p_dados #>> '{compra,id}' IS NULL THEN '{}'::jsonb
         ELSE jsonb_build_object('supply_pedido_compra_id', p_dados #>> '{compra,id}') END,
    p_dados);
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_uid, ''), true), set_config('request.jwt.claim.role', COALESCE(v_papel, ''), true), set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
  RETURN v;
END
$fn$;

-- A tarefa "Pagar fornecedor" de uma parcela (a de papel vago é outro tipo).
CREATE FUNCTION pg_temp.tarefa(p_oc uuid, p_parcela int)
RETURNS public.tarefas LANGUAGE sql AS $fn$
  SELECT t.* FROM public.tarefas t
   WHERE t.tipo = 'pagar_fornecedor' AND t.compra_id = p_oc
     AND t.chave_idempotencia LIKE '%:compra:' || p_oc::text || ':parcela:' || p_parcela::text
$fn$;

CREATE FUNCTION pg_temp.coluna(p_tarefa public.tarefas)
RETURNS text LANGUAGE sql AS $fn$
  SELECT c.nome FROM public.tarefa_colunas c WHERE c.id = p_tarefa.coluna_id
$fn$;

-- ---------------------------------------------------------------------------
-- 1. OC de R$ 1.000,01 em 2 parcelas: uma tarefa por parcela, na coluna certa
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev1, 'pagamento.solicitado', pg_temp.evento_supply(
  oc1, 'OC-0001', 1000.01, '11222333000181', '_t Fabrica de Canecas',
  jsonb_build_array(pg_temp.parcela(oc1, 1, 50, 500.01, 'entrada'),
                    pg_temp.parcela(oc1, 2, 50, 500.00, 'triagem_aprovada')))),
  'pedido de pagamento do Supply recebido') FROM _fx;

SELECT is((SELECT count(*)::int FROM public.tarefas t, _fx WHERE t.tipo = 'pagar_fornecedor' AND t.compra_id = oc1),
  2, 'uma tarefa "Pagar fornecedor" por parcela');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).titulo FROM _fx),
  'Pagar fornecedor _t Fabrica de Canecas — OC OC-0001, parcela 1 de 2', 'título com fornecedor, OC e parcela');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).descricao FROM _fx),
  'Parcela de R$ 500,01, vencimento em ' || to_char(CURRENT_DATE + 30, 'DD/MM/YYYY')
    || '. Pedido de pagamento do Promo Supply.', 'descrição com valor e vencimento em português');
SELECT is((SELECT q.slug FROM public.tarefa_quadros q, _fx WHERE q.id = (pg_temp.tarefa(oc1, 1)).quadro_id),
  'contas-a-pagar', 'no quadro Contas a Pagar');
SELECT is((SELECT pg_temp.coluna(pg_temp.tarefa(oc1, 1)) FROM _fx),
  'Pedidos de pagamento', 'parcela de entrada (liberada) entra em "Pedidos de pagamento"');
SELECT is((SELECT pg_temp.coluna(pg_temp.tarefa(oc1, 2)) FROM _fx),
  'Futuras / aguardando gatilho', 'saldo que espera a triagem entra em "Futuras / aguardando gatilho"');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).responsavel_id FROM _fx), (SELECT analista FROM _fx),
  'até R$ 5.000: quem ocupa o papel analista_financeiro');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).responsavel_origem FROM _fx), 'papel', 'responsável veio do papel, não de pessoa fixa');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).prazo FROM _fx),
  ((CURRENT_DATE + 30) + time '18:00') AT TIME ZONE 'America/Sao_Paulo',
  'prazo = vencimento da parcela, 18h de Brasília');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).ref_tipo || ':' || (pg_temp.tarefa(oc1, 1)).ref_id::text FROM _fx),
  (SELECT 'conta_pagar:' || c.id::text FROM public.contas_pagar c, _fx
    WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.parcela_atual = 1),
  'tarefa aponta para a conta a pagar da parcela');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).conclusao || '/' || (pg_temp.tarefa(oc1, 1)).evento_conclusao FROM _fx),
  'por_evento/pagamento.efetuado', 'só o pagamento efetuado fecha a tarefa');

-- ---------------------------------------------------------------------------
-- 2. Supply reenviando a mesma OC não duplica tarefa
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev1b, 'pagamento.solicitado', pg_temp.evento_supply(
  oc1, 'OC-0001', 1000.01, '11222333000181', '_t Fabrica de Canecas',
  jsonb_build_array(pg_temp.parcela(oc1, 1, 50, 500.01, 'entrada'),
                    pg_temp.parcela(oc1, 2, 50, 500.00, 'triagem_aprovada')))),
  'mesma OC com outro evento_id') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.tarefas t, _fx WHERE t.tipo = 'pagar_fornecedor' AND t.compra_id = oc1),
  2, 'continuam 2 tarefas');

-- ---------------------------------------------------------------------------
-- 3. Triagem aprovada libera o saldo: o cartão sai de "Futuras" sozinho
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev_triagem, 'triagem.aprovada',
  jsonb_build_object('compra', jsonb_build_object('id', oc1), 'liberacao', 'total', 'quantidade_aprovada', 100), 'estoki'), 'triagem.aprovada recebida') FROM _fx;
SELECT is((SELECT pg_temp.coluna(pg_temp.tarefa(oc1, 2)) FROM _fx),
  'Pedidos de pagamento', 'parcela liberada: cartão movido para "Pedidos de pagamento"');
SELECT is((SELECT (pg_temp.tarefa(oc1, 2)).status FROM _fx), 'backlog', 'segue aberta, esperando o pagamento');

-- ---------------------------------------------------------------------------
-- 4. PIX confirmado com comprovante (pagamento.efetuado) fecha a tarefa
-- ---------------------------------------------------------------------------
INSERT INTO public.asaas_transfers (id, empresa_id, asaas_id, valor, chave_pix, tipo_chave, status,
                                    idempotency_key, conta_pagar_id, fornecedor_id)
SELECT transferencia, empresa, 'tra_t_rb024', 500.01, 'chave', 'CNPJ', 'DONE', 'idem-' || transferencia, c.id, forn_a
  FROM _fx, public.contas_pagar c
 WHERE c.metadata ->> 'supply_pedido_compra_id' = oc1::text AND c.parcela_atual = 1;

-- Quem registra o comprovante é a edge, com service_role. Os dois: produção lê
-- `request.jwt.claims`, o auth.role() do cluster do replay lê `request.jwt.claim.role`.
SELECT set_config('request.jwt.claim.role', 'service_role', true),
       set_config('request.jwt.claims', '{"role":"service_role"}', true);

SELECT is((SELECT (public.registrar_comprovante_pagamento_pix(transferencia, 'emp/pagamentos/x/' || transferencia || '.pdf',
            'application/pdf', 4096, repeat('a', 64), 'https://exemplo.invalido/assinado?token=abc',
            now() + interval '7 days', CURRENT_DATE) ->> 'emitido')::boolean FROM _fx),
  true, 'pagamento.efetuado emitido para o Supply');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).status FROM _fx), 'done', 'a tarefa da parcela paga fechou sozinha');
SELECT is((SELECT (pg_temp.tarefa(oc1, 1)).resultado FROM _fx), 'Concluída pelo evento pagamento.efetuado',
  'resultado registra o fato que fechou');
SELECT ok((SELECT (pg_temp.tarefa(oc1, 1)).concluida_em IS NOT NULL FROM _fx), 'data de conclusão gravada');
SELECT is((SELECT pg_temp.coluna(pg_temp.tarefa(oc1, 1)) FROM _fx), 'Pago', 'cartão foi para a coluna "Pago"');
SELECT is((SELECT (pg_temp.tarefa(oc1, 2)).status FROM _fx), 'backlog', 'a outra parcela da mesma OC continua aberta');

-- ---------------------------------------------------------------------------
-- 5. Alçada (DD-43): acima de R$ 5.000 vai para a diretora financeira
-- ---------------------------------------------------------------------------
SELECT ok(pg_temp.receber(ev2, 'pagamento.solicitado', pg_temp.evento_supply(
  oc2, 'OC-0002', 8000, '22333444000181', '_t Tecelagem Sul',
  jsonb_build_array(pg_temp.parcela(oc2, 1, 100, 8000, 'entrada')))), 'OC de R$ 8.000') FROM _fx;
SELECT is((SELECT (pg_temp.tarefa(oc2, 1)).responsavel_id FROM _fx), (SELECT diretora FROM _fx),
  'acima de R$ 5.000: quem ocupa o papel diretora_financeira');

-- A alçada olha a OC inteira: parcela de R$ 3.000 de uma OC de R$ 6.000 é da diretora.
SELECT ok(pg_temp.receber(ev3, 'pagamento.solicitado', pg_temp.evento_supply(
  oc3, 'OC-0003', 6000, '22333444000181', '_t Tecelagem Sul',
  jsonb_build_array(pg_temp.parcela(oc3, 1, 50, 3000, 'entrada'),
                    pg_temp.parcela(oc3, 2, 50, 3000, 'triagem_aprovada')))), 'OC de R$ 6.000 em 2 parcelas de R$ 3.000') FROM _fx;
SELECT is((SELECT array_agg(t.responsavel_id ORDER BY t.chave_idempotencia) FROM public.tarefas t, _fx
            WHERE t.tipo = 'pagar_fornecedor' AND t.compra_id = oc3),
  (SELECT ARRAY[diretora, diretora] FROM _fx), 'as duas parcelas seguem a alçada do total da OC');

-- E458: a condição da R-01 tem `valor > 0`, mas o contexto do pagamento não
-- trazia a chave `valor`; `tarefas_avaliar_folha` lia nulo, respondia falso e
-- nenhuma parcela virava tarefa — o quadro Contas a Pagar ficou vazio em produção.
-- O contexto tem de entregar o valor da parcela com esse nome.
SELECT ok((private.tarefas_contexto_pagamento(
            (SELECT jsonb_build_object('supply_pedido_compra_id', oc1, 'parcela', 1) FROM _fx),
            '{}'::jsonb) ? 'valor'),
  'contexto do pagamento traz a chave `valor` que a regra R-01 confere');

-- Soma do dia do mesmo fornecedor: a 1ª OC de R$ 3.000 é do analista; a 2ª, que
-- leva o dia a R$ 6.000, é da diretora.
SELECT ok(pg_temp.receber(ev4, 'pagamento.solicitado', pg_temp.evento_supply(
  oc4, 'OC-0004', 3000, '33444555000181', '_t Grafica Centro',
  jsonb_build_array(pg_temp.parcela(oc4, 1, 100, 3000, 'entrada')))), '1ª OC do dia: R$ 3.000') FROM _fx;
SELECT ok(pg_temp.receber(ev5, 'pagamento.solicitado', pg_temp.evento_supply(
  oc5, 'OC-0005', 3000, '33444555000181', '_t Grafica Centro',
  jsonb_build_array(pg_temp.parcela(oc5, 1, 100, 3000, 'entrada')))), '2ª OC do dia, mesmo fornecedor: R$ 3.000') FROM _fx;
SELECT is((SELECT ARRAY[(pg_temp.tarefa(oc4, 1)).responsavel_id, (pg_temp.tarefa(oc5, 1)).responsavel_id] FROM _fx),
  (SELECT ARRAY[analista, diretora] FROM _fx), 'soma do dia passa de R$ 5.000: a 2ª OC sobe para a diretora');

-- ---------------------------------------------------------------------------
-- 6. Papel sem ocupante: a tarefa não se perde, fica na fila do time
-- ---------------------------------------------------------------------------
UPDATE public.acesso_papeis SET ativo = false WHERE papel = 'diretora_financeira';
SELECT ok(pg_temp.receber(ev6, 'pagamento.solicitado', pg_temp.evento_supply(
  oc6, 'OC-0006', 9000, '44555666000181', '_t Metalurgica Norte',
  jsonb_build_array(pg_temp.parcela(oc6, 1, 100, 9000, 'entrada')))), 'OC de R$ 9.000 sem diretora cadastrada') FROM _fx;
SELECT ok((SELECT (pg_temp.tarefa(oc6, 1)).responsavel_id IS NULL AND (pg_temp.tarefa(oc6, 1)).responsavel_origem = 'fila' FROM _fx),
  'tarefa criada sem responsável, na fila do time Financeiro');
SELECT is((SELECT count(*)::int FROM public.tarefas t, _fx
            WHERE t.tipo = 'papel_vago' AND t.origem_evento_id IS NOT NULL
              AND t.titulo = 'Papel diretora_financeira sem ocupante: definir responsável'
              AND t.status NOT IN ('done', 'cancelled')),
  1, 'e abre o aviso "Papel diretora_financeira sem ocupante"');

-- ---------------------------------------------------------------------------
-- 7. Parcela quitada pelo crédito do fornecedor não vira tarefa
-- ---------------------------------------------------------------------------
INSERT INTO public.fornecedor_creditos (empresa_id, fornecedor_id, origem, referencia, valor, saldo)
SELECT empresa, forn_e, 'devolucao', '_t devolucao rb024', 600, 600 FROM _fx;
SELECT ok(pg_temp.receber(ev7, 'pagamento.solicitado', pg_temp.evento_supply(
  oc7, 'OC-0007', 1000, '55666777000181', '_t Plasticos Leste',
  jsonb_build_array(pg_temp.parcela(oc7, 1, 50, 500, 'entrada'),
                    pg_temp.parcela(oc7, 2, 50, 500, 'entrada')))), 'OC com R$ 600 de crédito do fornecedor') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.tarefas t, _fx WHERE t.tipo = 'pagar_fornecedor' AND t.compra_id = oc7),
  1, 'só a parcela com valor a pagar vira tarefa');
SELECT is((SELECT (pg_temp.tarefa(oc7, 2)).descricao FROM _fx),
  'Parcela de R$ 400,00, vencimento em ' || to_char(CURRENT_DATE + 30, 'DD/MM/YYYY')
    || '. Pedido de pagamento do Promo Supply.', 'e mostra o valor que sobrou a pagar (R$ 400,00)');

-- ---------------------------------------------------------------------------
-- 8. Motor de tarefas falhando não derruba a conta a pagar, e a falha aparece
-- ---------------------------------------------------------------------------
-- Regra quebrada de propósito: prazo lido de um campo que não é data.
INSERT INTO public.regras_tarefa (sistema, nome, evento, tipo, titulo_modelo, time_id, quadro_id, coluna_id,
                                  responsavel, prazo_campo, chave_negocio)
SELECT 'finance', '_t regra quebrada', 'conta_pagar.criada', '_t_quebrada', 'x', q.time_id, q.id,
       (SELECT c.id FROM public.tarefa_colunas c WHERE c.quadro_id = q.id AND c.nome = 'Pedidos de pagamento'),
       '{"tipo":"fila"}'::jsonb, 'fornecedor', 'quebrada:{conta_pagar_id}'
  FROM public.tarefa_quadros q WHERE q.sistema = 'finance' AND q.slug = 'contas-a-pagar';

SELECT ok(pg_temp.receber(gen_random_uuid(), 'pagamento.solicitado', pg_temp.evento_supply(
  gen_random_uuid(), 'OC-0008', 700, '66777888000181', '_t Vidros Oeste',
  jsonb_build_array(pg_temp.parcela(gen_random_uuid(), 1, 100, 700, 'entrada')))), 'pedido recebido com o motor de tarefas falhando');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c, _fx WHERE c.fornecedor_id = forn_f),
  1, 'a conta a pagar foi criada mesmo assim');
SELECT is((SELECT count(*)::int FROM public.evento_publicacao_falha f
            WHERE f.tipo = 'conta_pagar.criada' AND f.motivo LIKE 'tarefa_nao_processada: %'),
  1, 'e a falha fica registrada com motivo "tarefa_nao_processada"');

-- ---------------------------------------------------------------------------
-- 9. As funções novas não ficam ao alcance do navegador
-- ---------------------------------------------------------------------------
SELECT ok(NOT has_function_privilege('authenticated', 'private.tarefas_contexto_pagamento(jsonb, jsonb)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'private.tarefas_contexto_pagamento(jsonb, jsonb)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'private.outbox_alimenta_tarefas()', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'private.outbox_alimenta_tarefas()', 'EXECUTE'),
  'usuário logado e anônimo não executam as funções do gatilho');

SELECT * FROM finish();

ROLLBACK;
