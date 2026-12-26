-- ============================================================
-- pgTAP: Finance no kit promo-tarefas 0.23.0
-- (migration 20261228170000_kit_0230_barramento_e_tarefas.sql)
--   psql "$DATABASE_URL" -f supabase/tests/sql/kit_0230_adocao.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(19);

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS u1, gen_random_uuid() AS u2, gen_random_uuid() AS u3,
       gen_random_uuid() AS c1, gen_random_uuid() AS c2, gen_random_uuid() AS c3,
       gen_random_uuid() AS ev_estranho, gen_random_uuid() AS ev_regra, gen_random_uuid() AS ev_ferias,
       gen_random_uuid() AS ev_cancela, gen_random_uuid() AS ev_rota;
GRANT SELECT ON _fx TO authenticated;

-- 1. Regras do Financeiro -------------------------------------------------------
SELECT is((SELECT array_agg(chave_regra ORDER BY chave_regra) FROM public.regras_tarefa
            WHERE sistema = 'finance' AND chave_regra IS NOT NULL),
          ARRAY['R-09', 'R-13', 'R-28', 'R-30b', 'R-31'], 'cinco regras do Financeiro gravadas');
SELECT is((SELECT count(*)::int FROM public.regras_tarefa WHERE sistema = 'finance' AND chave_regra IS NOT NULL AND ativa), 0,
          'todas desligadas');
SELECT is((SELECT count(*)::int FROM public.regras_tarefa WHERE sistema = 'finance' AND evento = 'conta_pagar.criada' AND ativa), 4,
          'a R-01 segue ligada, sem linha repetida');
SELECT is((public.tarefas_regras_semear('finance') -> 'criadas_desligadas'), '[]'::jsonb, 'carregar de novo não duplica');

-- 2. Tipo que ninguém trata ---------------------------------------------------------
SELECT ok(public.eventos_receber(ev_estranho, 'pedido.criado', 'champions', now(), '{}'::jsonb, '{"total": 1}'::jsonb), 'aviso desconhecido é aceito') FROM _fx;
SELECT is((SELECT erro FROM public.evento_inbox_erros e, _fx WHERE e.evento_id = ev_estranho AND e.resolvido_em IS NULL),
          'tipo_nao_tratado: pedido.criado', 'fica como erro aberto, como antes');
SELECT is((SELECT quantidade FROM public.evento_inbox_sem_tratador WHERE tipo = 'pedido.criado' AND origem = 'champions'), 1::bigint,
          'e aparece por tipo e origem');

-- 3. Tipo com regra ligada cuja condição não bate: nada a fazer, sem erro ---------------
UPDATE public.regras_tarefa SET ativa = true WHERE sistema = 'finance' AND chave_regra = 'R-13';
SELECT ok(public.eventos_receber(ev_regra, 'pedido.formalizado', 'champions', now(),
            jsonb_build_object('champions_pedido_id', gen_random_uuid()), '{"numero": "T-1", "valor_total": 0}'::jsonb), 'pedido de valor zero recebido') FROM _fx;
SELECT ok((SELECT processado_em IS NOT NULL AND motivo IS NULL FROM public.evento_inbox i, _fx WHERE i.evento_id = ev_regra),
          'processado');
SELECT is((SELECT count(*)::int FROM public.evento_inbox_erros e, _fx WHERE e.evento_id = ev_regra), 0, 'sem erro falso');

-- 4. Férias tiram a pessoa da distribuição pela data ------------------------------------
INSERT INTO auth.users (id, email) SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (u1), (u2), (u3)) v(u);
INSERT INTO public.acesso_usuario (auth_user_id, user_id, colaborador_id, dp_colaborador_id, email, ativo, time_id, situacao)
SELECT u1, u1, c1, c1, 'a@teste.invalid', true, 'financeiro', 'ativo' FROM _fx
UNION ALL SELECT u2, u2, c2, c2, 'b@teste.invalid', true, 'financeiro', 'ativo' FROM _fx
UNION ALL SELECT u3, u3, c3, c3, 'c@teste.invalid', true, 'compras', 'ativo' FROM _fx;
SELECT ok(public.tarefas_disponivel(c1), 'pessoa ativa está disponível') FROM _fx;
SELECT public.eventos_receber(ev_ferias, 'ferias.aprovada', 'dp', now(), '{}'::jsonb, jsonb_build_object(
  'dp_ferias_id', 'T-F1', 'dp_colaborador_id', c1, 'data_inicio', current_date - 1, 'data_fim', current_date + 5, 'status', 'aprovada')) FROM _fx;
SELECT ok(NOT public.tarefas_disponivel(c1), 'de férias hoje: não recebe tarefa') FROM _fx;
SELECT public.eventos_receber(ev_cancela, 'ferias.cancelada', 'dp', now(), '{}'::jsonb, jsonb_build_object(
  'dp_ferias_id', 'T-F1', 'dp_colaborador_id', c1, 'data_inicio', current_date - 1, 'data_fim', current_date + 5, 'ocorrido_em', now() + interval '1 second')) FROM _fx;
SELECT ok(public.tarefas_disponivel(c1), 'férias canceladas: volta') FROM _fx;

-- 5. Teste de rota continua fora dos tratadores --------------------------------------------
SELECT public.eventos_receber(ev_rota, 'kit.rota.teste', 'supply', now(), '{}'::jsonb, '{}'::jsonb) FROM _fx;
SELECT ok((SELECT processado_em IS NOT NULL FROM public.evento_inbox i, _fx WHERE i.evento_id = ev_rota), 'teste de rota já nasce processado');

-- 6. Quem está logado lê a própria linha e a do time ------------------------------------------
SELECT set_config('request.jwt.claim.sub', u1::text, true), set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true) FROM _fx;
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM public.acesso_usuario a, _fx WHERE a.auth_user_id = u1), 1, 'lê a própria linha');
SELECT is((SELECT count(*)::int FROM public.acesso_usuario a, _fx WHERE a.auth_user_id = u2), 1, 'lê o colega do mesmo time');
SELECT is((SELECT count(*)::int FROM public.acesso_usuario a, _fx WHERE a.auth_user_id = u3), 0, 'não lê outro time');
RESET ROLE;

-- 7. A pessoa pode chegar antes do chefe -----------------------------------------------------
SELECT set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;
SELECT lives_ok($$INSERT INTO public.acesso_usuario (colaborador_id, email, chefe_id, time_id, situacao)
  VALUES (gen_random_uuid(), 'sem-chefe@teste.invalid', '00000000-0000-4000-8000-0000000000aa', 'financeiro', 'ativo')$$,
  'pessoa cujo chefe ainda não chegou é gravada pelo servidor');
SELECT is((SELECT chefe_id FROM public.acesso_usuario WHERE email = 'sem-chefe@teste.invalid'),
          '00000000-0000-4000-8000-0000000000aa'::uuid, 'e o chefe fica anotado');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
