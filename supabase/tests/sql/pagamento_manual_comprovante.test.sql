-- ============================================================
-- pgTAP: RB-011 — comprovante obrigatório no pagamento manual, "não
-- realizado" com motivo padronizado e fila urgente × diária
-- (migration 20261215100000_pagamento_manual_comprovante_nao_realizado_fila.sql)
-- ------------------------------------------------------------
-- Tudo roda dentro de BEGIN/ROLLBACK, em Postgres descartável (nunca produção):
--   psql "$DATABASE_URL" -f supabase/tests/sql/pagamento_manual_comprovante.test.sql
--
-- Pressupõe a base do Finance com `movimentacoes` (gatilho que fecha a conta a
-- partir da saída), `anexos_financeiros`, `asaas_transfers`, `storage.objects`
-- e as migrations do RB-009 (parcelas do Supply) já aplicadas.
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(28);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS pagador,       -- financeiro da empresa
  gen_random_uuid() AS leitor,        -- sem papel financeiro
  gen_random_uuid() AS empresa,
  gen_random_uuid() AS fornecedor,
  gen_random_uuid() AS c_total,       -- pagamento total
  gen_random_uuid() AS c_parcial,     -- dois pagamentos parciais
  gen_random_uuid() AS c_conc,        -- origem conciliacao (extrato é a prova)
  gen_random_uuid() AS c_urgente,
  gen_random_uuid() AS c_diaria,
  gen_random_uuid() AS c_comum,
  gen_random_uuid() AS c_pix,
  gen_random_uuid() AS c_pago,
  gen_random_uuid() AS ev_u,
  gen_random_uuid() AS ev_d,
  gen_random_uuid() AS oc_u,
  gen_random_uuid() AS oc_d;
GRANT SELECT ON _fx TO anon, authenticated;

INSERT INTO auth.users (id, email) SELECT v.id, v.id::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (pagador), (leitor)) v(id);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, pagador, '_t Promo', '12345678000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, ativo)
SELECT u, empresa, true FROM _fx, LATERAL (VALUES (pagador), (leitor)) v(u);
-- handle_new_user (gatilho em auth.users) já cria o papel de todo usuário novo:
-- 'admin' para o primeiro do banco e 'visualizador' para os demais. Por isso aqui
-- não se insere papel, ajusta-se o que o gatilho deixou (a chave é user_id+role).
UPDATE public.user_roles SET role = 'financeiro' WHERE user_id = (SELECT pagador FROM _fx);
UPDATE public.user_roles SET role = 'visualizador' WHERE user_id = (SELECT leitor FROM _fx);
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT fornecedor, '_t Fabrica', '11.222.333/0001-81', empresa FROM _fx;

INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id)
SELECT c, '_t ' || n, v, DATE '2031-01-10', 'pendente', empresa, fornecedor, pagador
FROM _fx, LATERAL (VALUES
  (c_total, 'total', 1000), (c_parcial, 'parcial', 1000), (c_conc, 'conc', 500),
  (c_urgente, 'urgente', 100), (c_diaria, 'diaria', 100), (c_comum, 'comum', 100),
  (c_pix, 'pix', 300), (c_pago, 'pago', 200)) v(c, n, v);

CREATE FUNCTION pg_temp.como(p_user uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claims',
                    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

CREATE FUNCTION pg_temp.sem_usuario() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
$$;

-- Comprovante como o servidor (upload-anexo) registra: arquivo no bucket + linha com finalidade.
CREATE FUNCTION pg_temp.comprovante(p_conta uuid, p_nome text, p_quando timestamptz,
                                    p_arquivo_existe boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_path text := 'contas_pagar/' || p_conta || '/' || p_nome || '.pdf';
BEGIN
  IF p_arquivo_existe THEN
    INSERT INTO storage.objects (bucket_id, name) VALUES ('financeiro', v_path);
  END IF;
  INSERT INTO public.anexos_financeiros
    (entidade_id, entidade_tipo, empresa_id, nome_arquivo, storage_path, finalidade, created_at)
  VALUES (p_conta, 'contas_pagar', (SELECT empresa FROM _fx), p_nome || '.pdf', v_path,
          'comprovante_pagamento', p_quando);
END
$$;

CREATE FUNCTION pg_temp.paga(p_conta uuid, p_valor numeric, p_origem text DEFAULT 'manual')
RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.movimentacoes (empresa_id, tipo, valor, data_movimentacao, conta_pagar_id, origem)
  SELECT empresa, 'saida', p_valor, CURRENT_DATE, p_conta, p_origem FROM _fx;
$$;

-- 1. Sem comprovante: o pagamento manual NÃO fecha ---------------------------
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT throws_ok(
  $$ SELECT pg_temp.paga((SELECT c_total FROM _fx), 1000) $$,
  '23514', NULL, 'pagamento manual sem anexo é recusado pelo banco');
SELECT throws_like(
  $$ SELECT pg_temp.paga((SELECT c_total FROM _fx), 1000) $$,
  '%só fecha com comprovante%', 'a mensagem diz que falta o comprovante');
SELECT is((SELECT status FROM public.contas_pagar WHERE id = (SELECT c_total FROM _fx)),
          'pendente', 'a conta continua pendente');

-- 2. Anexo comum (documento, NF) não vale como comprovante --------------------
INSERT INTO storage.objects (bucket_id, name)
SELECT 'financeiro', 'contas_pagar/' || c_total || '/nf.pdf' FROM _fx;
SELECT pg_temp.sem_usuario();
INSERT INTO public.anexos_financeiros (entidade_id, entidade_tipo, empresa_id, nome_arquivo, storage_path)
SELECT c_total, 'contas_pagar', empresa, 'nf.pdf', 'contas_pagar/' || c_total || '/nf.pdf' FROM _fx;
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT throws_ok(
  $$ SELECT pg_temp.paga((SELECT c_total FROM _fx), 1000) $$,
  '23514', NULL, 'anexo de finalidade "documento" não vale como comprovante');

-- 3. Usuário não forja a finalidade pela API --------------------------------
SELECT throws_ok(
  $$ INSERT INTO public.anexos_financeiros (entidade_id, entidade_tipo, empresa_id, nome_arquivo, storage_path, finalidade)
     SELECT c_total, 'contas_pagar', empresa, 'falso.pdf', 'contas_pagar/' || c_total || '/nf.pdf', 'comprovante_pagamento' FROM _fx $$,
  '42501', NULL, 'usuário não grava finalidade comprovante_pagamento');
SELECT throws_ok(
  $$ UPDATE public.anexos_financeiros SET finalidade = 'comprovante_pagamento'
      WHERE entidade_id = (SELECT c_total FROM _fx) $$,
  '42501', NULL, 'usuário não promove um documento a comprovante');
SELECT throws_ok(
  $$ UPDATE public.anexos_financeiros SET finalidade = 'qualquer'
      WHERE entidade_id = (SELECT c_total FROM _fx) $$,
  '23514', NULL, 'finalidade fora da lista é recusada');

-- 4. Comprovante cujo arquivo não existe no bucket não vale -----------------------
SELECT pg_temp.sem_usuario();
SELECT pg_temp.comprovante((SELECT c_total FROM _fx), 'fantasma', now() - interval '1 hour', false);
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT throws_ok(
  $$ SELECT pg_temp.paga((SELECT c_total FROM _fx), 1000) $$,
  '23514', NULL, 'comprovante sem arquivo no storage é recusado');

-- 5. Com comprovante de verdade o pagamento fecha ---------------------------------
SELECT pg_temp.sem_usuario();
SELECT pg_temp.comprovante((SELECT c_total FROM _fx), 'pix-1', now() - interval '1 hour');
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT lives_ok(
  $$ SELECT pg_temp.paga((SELECT c_total FROM _fx), 1000) $$,
  'com comprovante anexado o pagamento manual é aceito');
SELECT is((SELECT status FROM public.contas_pagar WHERE id = (SELECT c_total FROM _fx)),
          'pago', 'e a conta fecha como paga');

-- 6. Pagamento parcial: cada pagamento exige o seu comprovante ----------------------
SELECT pg_temp.sem_usuario();
SELECT pg_temp.comprovante((SELECT c_parcial FROM _fx), 'p1', now() - interval '3 hour');
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT lives_ok(
  $$ SELECT pg_temp.paga((SELECT c_parcial FROM _fx), 400) $$,
  '1º pagamento parcial com o seu comprovante');
-- o pagamento acima nasceu "agora" (início da transação); o anterior ao 2º é esse.
SELECT is((SELECT status FROM public.contas_pagar WHERE id = (SELECT c_parcial FROM _fx)),
          'parcial', 'conta fica parcial');
SELECT throws_ok(
  $$ SELECT pg_temp.paga((SELECT c_parcial FROM _fx), 600) $$,
  '23514', NULL, '2º pagamento reaproveitando o comprovante do 1º é recusado');
SELECT pg_temp.sem_usuario();
SELECT pg_temp.comprovante((SELECT c_parcial FROM _fx), 'p2', now() + interval '1 hour');
SELECT pg_temp.como((SELECT pagador FROM _fx));
SELECT lives_ok(
  $$ SELECT pg_temp.paga((SELECT c_parcial FROM _fx), 600) $$,
  '2º pagamento com comprovante novo é aceito');

-- 7. Conciliação (extrato) e sistema não exigem anexo -------------------------------
SELECT lives_ok(
  $$ SELECT pg_temp.paga((SELECT c_conc FROM _fx), 500, 'conciliacao') $$,
  'baixa por conciliação bancária não exige comprovante anexado');

-- 8. Não realizado: exige um dos motivos -------------------------------------------
SELECT throws_like(
  $$ SELECT public.registrar_pagamento_nao_realizado((SELECT c_pix FROM _fx), 'porque sim') $$,
  '%exige um dos motivos%pix_erro%', 'motivo fora da lista é recusado, e a mensagem lista os motivos');
SELECT throws_like(
  $$ SELECT public.registrar_pagamento_nao_realizado((SELECT c_pix FROM _fx), NULL) $$,
  '%exige um dos motivos%', 'sem motivo é recusado');
SELECT lives_ok(
  $$ SELECT public.registrar_pagamento_nao_realizado((SELECT c_pix FROM _fx), 'boleto_erro', 'linha digitável não confere') $$,
  'com motivo padronizado o "não realizado" é registrado');
SELECT throws_ok(
  $$ SELECT public.registrar_pagamento_nao_realizado((SELECT c_pix FROM _fx), 'pix_erro') $$,
  '23505', NULL, 'uma ocorrência aberta por conta');
SELECT is((SELECT nao_realizado_motivo FROM public.vw_contas_pagar_painel WHERE id = (SELECT c_pix FROM _fx)),
          'boleto_erro', 'o painel mostra o motivo da ocorrência aberta');
SELECT pg_temp.como((SELECT leitor FROM _fx));
SELECT throws_ok(
  $$ SELECT public.registrar_pagamento_nao_realizado((SELECT c_comum FROM _fx), 'ja_pago') $$,
  '42501', NULL, 'quem não é admin/financeiro não registra');
SELECT pg_temp.como((SELECT pagador FROM _fx));

-- 9. Falha do Asaas abre sozinha com pix_erro; pagar fecha a ocorrência ------------------
SELECT pg_temp.sem_usuario();
INSERT INTO public.asaas_transfers (id, empresa_id, valor, status, conta_pagar_id, asaas_id)
SELECT gen_random_uuid(), empresa, 300, 'PENDING', c_urgente, 'tr_falha' FROM _fx;
UPDATE public.asaas_transfers SET status = 'FAILED' WHERE asaas_id = 'tr_falha';
SELECT is((SELECT motivo FROM public.pagamentos_nao_realizados
            WHERE conta_pagar_id = (SELECT c_urgente FROM _fx) AND resolvido_em IS NULL),
          'pix_erro', 'transferência FAILED registra "não realizado" com pix_erro');
SELECT pg_temp.comprovante((SELECT c_pix FROM _fx), 'ok-pix', now() + interval '2 hour');
UPDATE public.contas_pagar SET status = 'pago' WHERE id = (SELECT c_pix FROM _fx);
SELECT is((SELECT resolucao FROM public.pagamentos_nao_realizados
            WHERE conta_pagar_id = (SELECT c_pix FROM _fx)),
          'conta paga', 'conta que fecha como paga resolve a ocorrência');

-- 10. Fila urgente × diária ----------------------------------------------------------------
INSERT INTO public.evento_inbox (evento_id, tipo, origem) SELECT ev_u, 'teste.nada', 'supply' FROM _fx;
INSERT INTO public.evento_inbox (evento_id, tipo, origem) SELECT ev_d, 'teste.nada', 'supply' FROM _fx;
INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, gatilho,
   liberacao_status, liberada_em, valor_solicitado, conta_pagar_id, empresa_id, fornecedor_id, prioridade)
SELECT ev_u, 'supply', oc_u, 1, 1, oc_u || ':1', 'entrada', 'liberada', now(), 100, c_urgente, empresa, fornecedor, 'urgente' FROM _fx;
INSERT INTO public.pagamento_solicitado_parcelas
  (evento_id, origem, supply_pedido_compra_id, parcela, total_parcelas, parcela_chave, gatilho,
   liberacao_status, liberada_em, valor_solicitado, conta_pagar_id, empresa_id, fornecedor_id, prioridade)
SELECT ev_d, 'supply', oc_d, 1, 1, oc_d || ':1', 'entrada', 'liberada', now(), 100, c_diaria, empresa, fornecedor, 'diaria' FROM _fx;

SELECT results_eq(
  $$ SELECT id FROM public.vw_contas_pagar_painel
      WHERE id IN (SELECT c_comum FROM _fx UNION SELECT c_diaria FROM _fx UNION SELECT c_urgente FROM _fx)
      ORDER BY ordem_fila, data_vencimento, id $$,
  $$ SELECT c FROM _fx, LATERAL (VALUES (1, c_urgente), (2, c_diaria), (3, c_comum)) v(o, c) ORDER BY o $$,
  'ordenar por ordem_fila põe urgente, depois diária, depois o resto');
SELECT is((SELECT ordem_fila FROM public.vw_contas_pagar_painel WHERE id = (SELECT c_urgente FROM _fx)),
          0::smallint, 'urgente em aberto = 0');
SELECT is((SELECT ordem_fila FROM public.vw_contas_pagar_painel WHERE id = (SELECT c_total FROM _fx)),
          2::smallint, 'conta paga sai da frente da fila (= 2) mesmo que fosse urgente');
SELECT is((SELECT prioridade_pagamento FROM public.vw_contas_pagar_painel WHERE id = (SELECT c_diaria FROM _fx)),
          'diaria', 'a prioridade do pedido do Supply aparece no painel');

-- 11. RLS: quem não é financeiro não lê as ocorrências --------------------------------------------
SELECT pg_temp.como((SELECT leitor FROM _fx));
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM public.pagamentos_nao_realizados), 0,
          'leitor sem papel financeiro não vê ocorrências (RLS)');
RESET ROLE;

SELECT * FROM finish();

ROLLBACK;
