-- ============================================================
-- pgTAP: evento de tipo sem tratamento no Finance não desaparece
-- (migration 20261215120000_evento_inbox_tipo_nao_tratado.sql; desde a
--  20261225180000 a regra vive em public.eventos_tratador_do_sistema, chamado
--  pelo roteador do kit 0.20.7)
-- ------------------------------------------------------------
-- Antes: `private.processar_evento_recebido` saía com RETURN false quando o
-- tipo não era `pagamento.solicitado` nem gatilho de parcela. A edge
-- `eventos-inbox` já tinha respondido 202, logo a origem nunca reenvia: a
-- linha ficava em `evento_inbox` com `processado_em` nulo e sem nenhuma
-- linha em `evento_inbox_erros`. `pedido.criado` do Champions é um desses.
--
-- Este teste trava três coisas:
--   1. o tipo sem tratamento registra `tipo_nao_tratado: <tipo>` como erro
--      ABERTO, e `processado_em` continua nulo (dá para reprocessar depois);
--   2. `eventos_painel_resumo` expõe `entrada_parada`;
--   3. `entrada_parada` só conta evento recebido SEM erro aberto — ou seja,
--      acusa exatamente o buraco silencioso, e volta a zerar quando o erro
--      é registrado de novo.
--
-- Tudo roda dentro de BEGIN/ROLLBACK.
--   psql "$DATABASE_URL" -f supabase/tests/sql/evento_inbox_tipo_nao_tratado.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(13);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS ev_novo,
  gen_random_uuid() AS admin_uid;

-- ------------------------------------------------------------
-- 1. A caixa de entrada aceita o evento (a edge já respondeu 202).
-- ------------------------------------------------------------
SELECT ok(
  (SELECT public.eventos_receber(
            ev_novo, 'pedido.criado', 'promo_champions', now(),
            jsonb_build_object('champions_order_id', '_t-ord-1'),
            jsonb_build_object('total', 1234.56))
     FROM _fx),
  'eventos_receber aceita pedido.criado (tipo que o Finance ainda nao trata)'
);

SELECT is(
  (SELECT count(*)::int FROM public.evento_inbox i, _fx f
    WHERE i.evento_id = f.ev_novo AND i.processado_em IS NULL),
  1,
  'o evento fica guardado em evento_inbox com processado_em nulo'
);

-- ------------------------------------------------------------
-- 2. O descarte silencioso virou erro visível.
-- ------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM public.evento_inbox_erros e, _fx f
    WHERE e.evento_id = f.ev_novo),
  1,
  'tipo sem tratamento registra exatamente uma linha em evento_inbox_erros'
);

SELECT is(
  (SELECT e.erro FROM public.evento_inbox_erros e, _fx f WHERE e.evento_id = f.ev_novo),
  'tipo_nao_tratado: pedido.criado',
  'o erro diz qual tipo ficou sem tratamento'
);

SELECT ok(
  (SELECT e.resolvido_em IS NULL FROM public.evento_inbox_erros e, _fx f
    WHERE e.evento_id = f.ev_novo),
  'o erro nasce ABERTO (resolvido_em nulo), entao aparece em entrada_com_erro'
);

SELECT is(
  (SELECT e.tentativas FROM public.evento_inbox_erros e, _fx f WHERE e.evento_id = f.ev_novo),
  2,
  'o recebimento do kit tenta duas vezes (gatilho da inbox + eventos_receber) e soma na mesma linha'
);

-- ------------------------------------------------------------
-- 3. Reprocessar enquanto o tratamento não existe: falha de novo, sem
--    marcar como processado e sem fechar o erro.
-- ------------------------------------------------------------
SELECT is(
  (SELECT private.processar_evento_recebido(ev_novo) FROM _fx),
  false,
  'reprocessar antes de existir tratamento continua devolvendo false'
);

SELECT is(
  (SELECT e.tentativas FROM public.evento_inbox_erros e, _fx f WHERE e.evento_id = f.ev_novo),
  3,
  'reprocessar soma tentativa em vez de criar outra linha'
);

SELECT ok(
  (SELECT i.processado_em IS NULL FROM public.evento_inbox i, _fx f
    WHERE i.evento_id = f.ev_novo),
  'processado_em segue nulo: eventos_reprocessar_entrada ainda pega esta linha'
);

-- ------------------------------------------------------------
-- 4. Painel: entrada_parada existe e mede o buraco, não o erro conhecido.
-- ------------------------------------------------------------
-- Só (id, email): as colunas que existem tanto em produção quanto no cluster
-- do replay (scripts/db/replay-bootstrap.sql).
INSERT INTO auth.users (id, email)
SELECT admin_uid, admin_uid::text || '@teste.invalid' FROM _fx;

-- ON CONFLICT: o cadastro de usuário já pode criar o papel por gatilho.
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT admin_uid, 'admin', true FROM _fx
ON CONFLICT (user_id, role) DO NOTHING;

-- Os dois: produção lê `request.jwt.claims`, o auth.uid() do cluster do
-- replay lê `request.jwt.claim.sub`.
SELECT set_config('request.jwt.claim.sub', (SELECT admin_uid::text FROM _fx), true),
       set_config('request.jwt.claims',
                  (SELECT json_build_object('sub', admin_uid, 'role', 'authenticated')::text
                     FROM _fx),
                  true);

SELECT ok(
  (SELECT public.is_user_admin()),
  'guarda do proprio teste: a sessao esta como admin'
);

SELECT ok(
  (SELECT public.eventos_painel_resumo() ? 'entrada_parada'),
  'eventos_painel_resumo expoe entrada_parada'
);

CREATE TEMP TABLE _base AS
SELECT (public.eventos_painel_resumo()->>'entrada_parada')::bigint AS parada;

-- Apaga o rastro: é exatamente o estado que o codigo antigo deixava.
DELETE FROM public.evento_inbox_erros e USING _fx f WHERE e.evento_id = f.ev_novo;

SELECT is(
  (SELECT (public.eventos_painel_resumo()->>'entrada_parada')::bigint),
  (SELECT parada + 1 FROM _base),
  'evento recebido SEM erro aberto sobe entrada_parada (o buraco é medido)'
);

-- Registra o erro de novo pelo mesmo trilho do codigo novo.
SELECT private.processar_evento_recebido(ev_novo) FROM _fx;

SELECT is(
  (SELECT (public.eventos_painel_resumo()->>'entrada_parada')::bigint),
  (SELECT parada FROM _base),
  'com o erro registrado, entrada_parada volta ao valor de base'
);

SELECT * FROM finish();
ROLLBACK;
