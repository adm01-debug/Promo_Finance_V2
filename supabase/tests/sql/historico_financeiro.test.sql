-- pgTAP: histórico financeiro (20270101130000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/historico_financeiro.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(9);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS dono, gen_random_uuid() AS outro,
  gen_random_uuid() AS empresa, gen_random_uuid() AS centro;
GRANT SELECT ON _fx TO authenticated;
INSERT INTO auth.users (id, email) SELECT dono, '_t.hist1@teste.invalid' FROM _fx UNION ALL SELECT outro, '_t.hist2@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, dono, '_t hist', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, ativo) SELECT dono, empresa, true FROM _fx ON CONFLICT DO NOTHING;

CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p::text, true),
         set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true) $$;
CREATE FUNCTION pg_temp.linhas() RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM public.auditoria_financeira WHERE tabela = 'centros_custo' AND registro_id = (SELECT centro FROM _fx) $$;

SELECT is((SELECT count(*)::int FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid WHERE p.proname = 'fn_auditoria_financeira'),
          8, 'as 8 tabelas gravam, uma vez cada');

SELECT pg_temp.como(dono) FROM _fx;
INSERT INTO public.centros_custo (id, empresa_id, user_id, codigo, nome) SELECT centro, empresa, dono, '_t1', 'Antigo' FROM _fx;
UPDATE public.centros_custo SET nome = 'Novo' WHERE id = (SELECT centro FROM _fx);
SELECT is(pg_temp.linhas(), 2::bigint, 'criar e alterar ficam no histórico');
SELECT is((SELECT dados_antigos ->> 'nome' || ' > ' || (dados_novos ->> 'nome') FROM public.auditoria_financeira
            WHERE registro_id = (SELECT centro FROM _fx) AND operacao = 'UPDATE'), 'Antigo > Novo', 'com o antes e o depois');
SELECT is((SELECT count(*)::int FROM public.auditoria_financeira f, _fx WHERE f.registro_id = centro AND f.user_id = dono AND f.empresa_id = empresa),
          2, 'com autor e empresa');

UPDATE public.centros_custo SET updated_at = now() + interval '1 hour' WHERE id = (SELECT centro FROM _fx);
SELECT is(pg_temp.linhas(), 2::bigint, 'mudar só a hora da atualização não gera linha');

SET LOCAL ROLE authenticated;
SELECT is(pg_temp.linhas(), 2::bigint, 'quem tem acesso à empresa lê o histórico');
SELECT pg_temp.como(outro) FROM _fx;
SELECT is(pg_temp.linhas(), 0::bigint, 'quem não tem acesso não lê');
RESET ROLE;

ALTER TABLE public.auditoria_financeira ADD CONSTRAINT _t_recusa CHECK (operacao <> 'DELETE') NOT VALID;
SELECT lives_ok('DELETE FROM public.centros_custo WHERE id = (SELECT centro FROM _fx)', 'falha no histórico não impede a operação');
SELECT ok(NOT EXISTS (SELECT 1 FROM public.centros_custo WHERE id = (SELECT centro FROM _fx)), 'e a operação vale');

SELECT * FROM finish();
ROLLBACK;
