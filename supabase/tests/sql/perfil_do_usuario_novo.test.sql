-- ============================================================
-- pgTAP: usuário novo nasce com perfil (migration 20261231224000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/perfil_do_usuario_novo.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(7);

CREATE TEMP TABLE _u AS SELECT gen_random_uuid() AS com_nome, gen_random_uuid() AS sem_nome, gen_random_uuid() AS falha, gen_random_uuid() AS antigo;

-- Onde o gatilho antigo existe (replay), os dois convivem.
SELECT lives_ok($$ INSERT INTO auth.users (id, email) SELECT antigo, antigo || '@teste.invalid' FROM _u $$, 'convive com o gatilho antigo');

-- Como em produção: sem o gatilho antigo.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
INSERT INTO auth.users (id, email, raw_user_meta_data) SELECT com_nome, 'com@teste.invalid', '{"full_name": "Ana Teste"}' FROM _u;
INSERT INTO auth.users (id, email, raw_user_meta_data) SELECT sem_nome, 'sem@teste.invalid', '{"full_name": " "}' FROM _u;

SELECT is((SELECT concat_ws('|', p.full_name, p.email, p.user_id = p.id) FROM public.profiles p, _u WHERE p.id = com_nome), 'Ana Teste|com@teste.invalid|t', 'perfil com o nome do convite');
SELECT is((SELECT p.full_name FROM public.profiles p, _u WHERE p.id = sem_nome), 'sem@teste.invalid', 'sem nome, usa o e-mail');
SELECT is((SELECT count(*)::int FROM public.user_roles r, _u WHERE r.user_id = com_nome), 0, 'não dá papel');
SELECT is((SELECT count(*)::int FROM public.user_empresas e, _u WHERE e.user_id = com_nome), 0, 'não dá empresa');

-- Falha no perfil não impede o usuário.
ALTER TABLE public.profiles ADD CONSTRAINT _t_recusa CHECK (email <> 'falha@teste.invalid') NOT VALID;
SELECT lives_ok($$ INSERT INTO auth.users (id, email) SELECT falha, 'falha@teste.invalid' FROM _u $$, 'perfil recusado não derruba o cadastro');
SELECT is((SELECT count(*)::int FROM auth.users u, _u WHERE u.id = falha), 1, 'o usuário existe');

SELECT * FROM finish();
ROLLBACK;
