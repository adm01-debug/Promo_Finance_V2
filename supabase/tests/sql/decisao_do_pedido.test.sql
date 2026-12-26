-- pgTAP: sinal obrigatório do cliente novo, modo fiscal por pedido e recusa com motivo
-- (migration 20261228090000). Postgres descartável, dentro de BEGIN/ROLLBACK:
--   psql "$DATABASE_URL" -f supabase/tests/sql/decisao_do_pedido.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
-- O replay local não concede o que a Supabase concede por padrão.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
SELECT plan(26);

CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS analista, gen_random_uuid() AS leitor, gen_random_uuid() AS empresa,
  gen_random_uuid() AS novo, gen_random_uuid() AS recorrente, gen_random_uuid() AS recusado;
GRANT SELECT ON _fx TO authenticated, service_role;

INSERT INTO auth.users (id, email)
SELECT analista, 'analista@teste.invalid' FROM _fx UNION ALL SELECT leitor, 'leitor@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, analista, '_t Promo', '12345678000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, ativo)
SELECT u, empresa, true FROM _fx, LATERAL (VALUES (analista), (leitor)) v(u);
INSERT INTO public.user_roles (user_id, role) SELECT analista, 'financeiro' FROM _fx;
INSERT INTO public.user_roles (user_id, role) SELECT leitor, 'visualizador' FROM _fx ON CONFLICT DO NOTHING;

SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true),
       set_config('request.jwt.claim.role', 'service_role', true);
SET LOCAL ROLE service_role;

INSERT INTO public.analises_credito (id, referencia_externa, empresa_id, valor_pedido, cliente_novo)
SELECT novo, '_t novo', empresa, 1000, true FROM _fx
UNION ALL SELECT recorrente, '_t recorrente', empresa, 1000, false FROM _fx
UNION ALL SELECT recusado, '_t recusado', empresa, 1000, true FROM _fx;

SELECT throws_ok($$ UPDATE public.analises_credito SET status='aprovado', modo_fiscal='venda_na_saida', modo_fiscal_alinhado=true WHERE id=(SELECT novo FROM _fx) $$,
  '23514', 'sinal_obrigatorio', 'cliente novo sem sinal não é aprovado');
SELECT throws_ok($$ UPDATE public.analises_credito SET status='aprovado', sinal_percentual=30 WHERE id=(SELECT novo FROM _fx) $$,
  '23514', 'modo_fiscal_obrigatorio', 'sem modo fiscal não é aprovado');
SELECT throws_ok($$ UPDATE public.analises_credito SET status='aprovado', sinal_percentual=30, modo_fiscal='venda_na_saida' WHERE id=(SELECT novo FROM _fx) $$,
  '23514', 'modo_fiscal_sem_alinhamento', 'sem alinhar com o vendedor não é aprovado');
SELECT throws_ok($$ UPDATE public.analises_credito SET sinal_percentual=0 WHERE id=(SELECT novo FROM _fx) $$,
  '23514', NULL, 'sinal zero é recusado');
SELECT throws_ok($$ UPDATE public.analises_credito SET sinal_percentual=100.01 WHERE id=(SELECT novo FROM _fx) $$,
  '23514', NULL, 'sinal acima de 100 é recusado');
SELECT throws_ok($$ UPDATE public.analises_credito SET modo_fiscal='venda_a_ordem' WHERE id=(SELECT novo FROM _fx) $$,
  '23514', NULL, 'modo fiscal fora da lista é recusado');
SELECT throws_ok($$ INSERT INTO public.analises_credito (referencia_externa, status) VALUES ('_t direto', 'aprovado') $$,
  '23514', 'sinal_obrigatorio', 'nem inserindo já aprovado a regra é pulada');

SELECT lives_ok($$ UPDATE public.analises_credito SET status='aprovado', sinal_percentual=30, modo_fiscal='venda_na_saida', modo_fiscal_alinhado=true, decidido_por=(SELECT analista FROM _fx) WHERE id=(SELECT novo FROM _fx) $$,
  'com os três campos é aprovado');
SELECT is((SELECT modo_fiscal_versao FROM public.analises_credito WHERE id=(SELECT novo FROM _fx)), 1, 'primeira versão do modo fiscal');
SELECT lives_ok($$ UPDATE public.analises_credito SET status='aprovado', modo_fiscal='remessa_e_venda_apos_entrega', modo_fiscal_alinhado=true WHERE id=(SELECT recorrente FROM _fx) $$,
  'cliente recorrente não é obrigado a ter sinal');

SELECT throws_ok($$ UPDATE public.analises_credito SET status='reprovado', parecer='x' WHERE id=(SELECT recusado FROM _fx) $$,
  '23514', 'motivo_recusa_obrigatorio', 'recusa sem o tipo do motivo não passa');
SELECT throws_ok($$ UPDATE public.analises_credito SET status='reprovado', motivo_recusa='margem', parecer='  ' WHERE id=(SELECT recusado FROM _fx) $$,
  '23514', 'parecer_obrigatorio', 'recusa sem explicação não passa');
SELECT lives_ok($$ UPDATE public.analises_credito SET status='reprovado', motivo_recusa='margem', parecer='margem baixa', margem_abaixo_de_2x=true, aprovacao_comercial='{"motivo":"cliente estratégico"}' WHERE id=(SELECT recusado FROM _fx) $$,
  'Financeiro recusa por margem mesmo com aprovação comercial');

SELECT throws_ok($$ UPDATE public.analises_credito SET sinal_percentual=50 WHERE id=(SELECT novo FROM _fx) $$,
  '23514', 'sinal_ja_decidido', 'sinal não muda depois de aprovado');
SELECT throws_ok($$ UPDATE public.analises_credito SET modo_fiscal='remessa_e_venda_apos_entrega' WHERE id=(SELECT novo FROM _fx) $$,
  '23514', 'modo_fiscal_so_por_alteracao_registrada', 'modo fiscal não muda por fora do registro');
SELECT lives_ok($$ UPDATE public.analises_credito SET callback_status='enviado' WHERE id=(SELECT novo FROM _fx) $$,
  'marcar o aviso ao Champions continua funcionando');

SELECT throws_ok($$ SELECT public.alterar_modo_fiscal_pedido((SELECT novo FROM _fx), 'remessa_e_venda_apos_entrega', ' ', (SELECT analista FROM _fx)) $$,
  '23514', 'motivo_obrigatorio', 'mudança sem motivo é recusada');
SELECT throws_ok($$ SELECT public.alterar_modo_fiscal_pedido((SELECT novo FROM _fx), 'remessa_e_venda_apos_entrega', 'x', (SELECT leitor FROM _fx)) $$,
  '42501', 'sem_permissao', 'quem não é do Financeiro não muda');
SELECT throws_ok($$ SELECT public.alterar_modo_fiscal_pedido((SELECT novo FROM _fx), 'venda_na_saida', 'x', (SELECT analista FROM _fx)) $$,
  '23514', 'modo_fiscal_sem_mudanca', 'mesmo modo não gera registro');
SELECT is((SELECT (public.alterar_modo_fiscal_pedido((SELECT novo FROM _fx), 'remessa_e_venda_apos_entrega', 'cliente pediu', (SELECT analista FROM _fx))).modo_fiscal_versao), 2,
  'mudança registrada sobe a versão');
SELECT is((SELECT modo_fiscal_callback_status FROM public.analises_credito WHERE id=(SELECT novo FROM _fx)), 'pendente', 'e pede aviso ao Champions');
SELECT is((SELECT array_agg(acao ORDER BY acao) FROM public.analises_credito_historico WHERE analise_id=(SELECT novo FROM _fx)),
  ARRAY['aprovado','modo_fiscal_alterado'], 'histórico guarda decisão e mudança');
SELECT throws_ok($$ DELETE FROM public.analises_credito_historico $$, '42501', NULL, 'histórico não se apaga');

RESET ROLE;
CREATE FUNCTION pg_temp.como(p_user uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p_user::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
SELECT pg_temp.como((SELECT analista FROM _fx));
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM public.analises_credito_historico), 4, 'Financeiro da empresa lê o histórico');
SELECT throws_ok($$ SELECT public.alterar_modo_fiscal_pedido((SELECT novo FROM _fx), 'venda_na_saida', 'x', (SELECT analista FROM _fx)) $$,
  '42501', NULL, 'usuário logado não chama a função direto');
RESET ROLE;
SELECT pg_temp.como((SELECT leitor FROM _fx));
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM public.analises_credito_historico), 0, 'quem não é do Financeiro não lê');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
