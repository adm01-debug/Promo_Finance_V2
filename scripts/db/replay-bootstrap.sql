-- Fixture do replay local: objetos que a PLATAFORMA Supabase provê.
-- Nada aqui corrige migration; serve para o replay poder rodar fora da Supabase.
-- Usado por scripts/db/replay-migrations.sh (issue #90).
-- Objetos que a PLATAFORMA Supabase provê e que o replay local não tem.
-- Nada aqui é correção de repo: é fixture para o replay poder rodar.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE supabase_admin SUPERUSER NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE supabase_auth_admin NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE supabase_storage_admin NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE dashboard_user NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticator NOINHERIT NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE pgbouncer NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS storage;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS graphql_public;
CREATE SCHEMA IF NOT EXISTS realtime;
CREATE SCHEMA IF NOT EXISTS vault;
-- publicação do realtime: criada pela plataforma
DO $$ BEGIN CREATE PUBLICATION supabase_realtime; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- auth: tabelas e funções que as migrations referenciam
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text, phone text, encrypted_password text,
  raw_user_meta_data jsonb, raw_app_meta_data jsonb,
  email_confirmed_at timestamptz, last_sign_in_at timestamptz,
  banned_until timestamptz, deleted_at timestamptz,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS auth.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
  not_after timestamptz
);
CREATE TABLE IF NOT EXISTS auth.identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text, identity_data jsonb, created_at timestamptz DEFAULT now()
);
-- No Supabase, auth.uid() le request.jwt.claims (o JWT inteiro) com fallback para
-- request.jwt.claim.sub. O stub daqui lia so o fallback, entao teste que autentica
-- do jeito do PostgREST (set_config('request.jwt.claims', '{"sub":...}')) via auth.uid()
-- nulo e batia no trigger "Acesso negado: autenticacao requerida".
-- VOLATILE, nao STABLE: numa funcao SQL STABLE o corrente_setting() da clausula
-- entra no plano cacheado e a leitura fica presa ao valor de quando a funcao foi
-- planejada. Teste que faz set_config(...), SET LOCAL ROLE e RESET ROLE dentro da
-- mesma transacao lia o claim ja limpo e auth.uid() voltava nulo. No Supabase real
-- a funcao e stable mas nao ha plano reaproveitado entre os requests do PostgREST.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql VOLATILE AS $f$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    NULLIF(current_setting('request.jwt.claim.sub', true), '')
  )::uuid
$f$;
-- Sem isto, qualquer SELECT ... auth.uid() rodando como authenticated/service_role
-- morre antes da funcao: a extensao auth nasce sem GRANT nesse bootstrap.
GRANT USAGE ON SCHEMA auth TO authenticated, anon, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated, anon, service_role;
-- A plataforma ja da ao service_role tudo em public e no default privileges o
-- "arwd" do authenticated; aqui nenhum dos dois vem de fabrica, e sem isso todo
-- teste que chama funcao pela API (SET LOCAL ROLE) morre em "permission denied for table".
GRANT USAGE ON SCHEMA public TO authenticated, anon, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $f$ SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'authenticated') $f$;
CREATE OR REPLACE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $f$ SELECT NULLIF(current_setting('request.jwt.claim.email', true), '') $f$;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $f$ SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $f$;
-- storage
CREATE TABLE IF NOT EXISTS storage.buckets (
  id text PRIMARY KEY, name text NOT NULL, owner uuid, public boolean DEFAULT false,
  file_size_limit bigint, allowed_mime_types text[],
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets(id),
  name text, owner uuid, metadata jsonb, path_tokens text[],
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $f$ SELECT string_to_array(name, '/') $f$;
-- vault (secrets)
CREATE TABLE IF NOT EXISTS vault.secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE, secret text, description text, created_at timestamptz DEFAULT now()
);
-- A plataforma Supabase entrega vault.create_secret; sem ela a migration e as
-- provas que gravam segredo de destino abortam no replay.
CREATE OR REPLACE FUNCTION vault.create_secret(new_secret text, new_name text, new_description text DEFAULT NULL)
RETURNS uuid LANGUAGE sql AS $f$
  INSERT INTO vault.secrets (name, secret, description)
  VALUES (new_name, new_secret, new_description)
  ON CONFLICT (name) DO UPDATE SET secret = EXCLUDED.secret
  RETURNING id
$f$;
-- controle de migrations: criado pelo CLI do Supabase, não por migration
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
  version text PRIMARY KEY, statements text[], name text
);
-- pg_cron / pg_net / http: extensões da plataforma.
-- Com o pg_cron pré-carregado (shared_preload_libraries) a extensão REAL instala,
-- e é ela quem cria o schema `cron` e as funções — simular aqui faz as migrations
-- quebrarem em "schema cron already exists". O stub só entra quando a extensão
-- não está disponível, mantendo o harness rodável em container comum.
DO $boot$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RETURN;
  END IF;
  CREATE SCHEMA IF NOT EXISTS cron;
CREATE TABLE IF NOT EXISTS cron.job (
  jobid bigserial PRIMARY KEY, schedule text, command text, nodename text DEFAULT 'localhost',
  nodeport int DEFAULT 5432, database text, username text, active boolean DEFAULT true,
  jobname text UNIQUE
);
CREATE TABLE IF NOT EXISTS cron.job_run_details (
  jobid bigint, runid bigserial PRIMARY KEY, job_pid int, database text, username text,
  command text, status text, return_message text, start_time timestamptz, end_time timestamptz
);
CREATE OR REPLACE FUNCTION cron.schedule(p_jobname text, p_schedule text, p_command text) RETURNS bigint
  LANGUAGE sql AS $f$ INSERT INTO cron.job(jobname, schedule, command) VALUES (p_jobname, p_schedule, p_command)
    ON CONFLICT (jobname) DO UPDATE SET schedule = excluded.schedule, command = excluded.command
    RETURNING jobid $f$;
CREATE OR REPLACE FUNCTION cron.schedule(p_schedule text, p_command text) RETURNS bigint
  LANGUAGE sql AS $f$ INSERT INTO cron.job(schedule, command) VALUES (p_schedule, p_command) RETURNING jobid $f$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobname text) RETURNS boolean
  LANGUAGE sql AS $f$ DELETE FROM cron.job WHERE jobname = p_jobname RETURNING true $f$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobid bigint) RETURNS boolean
  LANGUAGE sql AS $f$ DELETE FROM cron.job WHERE jobid = p_jobid RETURNING true $f$;
CREATE OR REPLACE FUNCTION cron.alter_job(job_id bigint, schedule text DEFAULT NULL, command text DEFAULT NULL,
  database text DEFAULT NULL, username text DEFAULT NULL, active boolean DEFAULT NULL) RETURNS void
  LANGUAGE sql AS $f$ UPDATE cron.job SET schedule = coalesce(alter_job.schedule, job.schedule),
    command = coalesce(alter_job.command, job.command), active = coalesce(alter_job.active, job.active)
    WHERE jobid = job_id $f$;
END
$boot$;
DO $$ BEGIN CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN CREATE EXTENSION IF NOT EXISTS http WITH SCHEMA extensions; EXCEPTION WHEN OTHERS THEN NULL; END $$;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;
