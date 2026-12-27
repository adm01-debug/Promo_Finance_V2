-- ============================================================
-- pgTAP: espera após senha errada (migration 20261229130000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/tentativa_de_entrada.test.sql
-- Postgres descartável com o esquema de produção, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(20);

-- Uma etapa como o servidor chama; `erra` faz as duas de uma senha errada.
CREATE FUNCTION pg_temp.etapa(p_ip text, p_etapa text, p_email text DEFAULT 'Pessoa@Teste.invalid') RETURNS int LANGUAGE plpgsql AS $$
DECLARE v int; BEGIN
  SET LOCAL ROLE service_role; v := public.tentativa_de_entrada(p_email, p_ip::inet, p_etapa); RESET ROLE; RETURN v;
END $$;
CREATE FUNCTION pg_temp.erra(p_ip text, p_email text DEFAULT 'pessoa@teste.invalid') RETURNS int LANGUAGE plpgsql AS $$
DECLARE v int := pg_temp.etapa(p_ip, 'inicio', p_email); BEGIN
  RETURN CASE WHEN v > 0 THEN v ELSE pg_temp.etapa(p_ip, 'errada', p_email) END;
END $$;
CREATE FUNCTION pg_temp.passa(p interval) RETURNS void LANGUAGE sql AS $$
  UPDATE public.login_attempts SET locked_until = locked_until - p, last_attempt_at = last_attempt_at - p $$;
CREATE FUNCTION pg_temp.como(p_role text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE format('SET LOCAL ROLE %I', p_role); EXECUTE p_sql; RESET ROLE; RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

SELECT is(pg_temp.erra('200.1.1.1'), 0, '1º erro: sem espera');
SELECT is(pg_temp.erra('200.1.1.1'), 0, '2º erro: sem espera');
SELECT is(pg_temp.erra('200.1.1.1'), 60, '3º erro: 1 minuto');
SELECT is(pg_temp.etapa('200.9.9.9', 'inicio'), 0, 'a mesma conta entra de outro endereço');
SELECT is(pg_temp.etapa('200.9.9.9', 'certa'), 0, 'e entra certo por lá');
SELECT is(pg_temp.etapa('200.1.1.1', 'inicio'), 60, 'sem tirar a espera de quem errou');
SELECT is(pg_temp.erra('200.1.1.1', 'colega@teste.invalid'), 0, 'colega no mesmo endereço não espera');

SELECT pg_temp.passa('50 seconds');
SELECT is(pg_temp.etapa('200.1.1.1', 'inicio'), 10, 'insistir durante a espera');
SELECT is(pg_temp.etapa('200.1.1.1', 'inicio'), 10, 'não renova nem aumenta');
SELECT is((SELECT attempt_count FROM public.login_attempts WHERE email = 'pessoa@teste.invalid' AND ip_address = '200.1.1.1'), 3, 'e não é contado');
SELECT pg_temp.passa('11 seconds');
SELECT is(pg_temp.erra('200.1.1.1'), 300, 'passado o prazo, o 4º erro espera 5 minutos');
SELECT pg_temp.passa('6 minutes');
SELECT is(pg_temp.etapa('200.1.1.1', 'inicio') + pg_temp.etapa('200.1.1.1', 'certa'), 0, 'senha certa');
SELECT is(pg_temp.erra('200.1.1.1'), 0, 'zera a contagem');

SELECT is((SELECT sum(pg_temp.erra('200.3.3.3', 'p' || n || '@teste.invalid'))::int FROM generate_series(1, 20) n), 0, '20 pessoas do mesmo endereço erram uma vez: ninguém espera');
SELECT is(pg_temp.etapa('200.4.4.4', 'inicio') + pg_temp.etapa('200.4.4.4', 'desfaz') + pg_temp.etapa('200.4.4.4', 'inicio') + pg_temp.etapa('200.4.4.4', 'desfaz')
  + pg_temp.erra('200.4.4.4') + pg_temp.erra('200.4.4.4'), 0, 'senha que não chegou a ser conferida não conta');
UPDATE public.login_attempts SET attempt_count = 9, last_attempt_at = now() - interval '25 hours' WHERE ip_address = '200.4.4.4';
SELECT is(pg_temp.erra('200.4.4.4'), 0, 'um dia depois, começa do zero');

SELECT is(pg_temp.como('anon', $$SELECT public.tentativa_de_entrada('x@y.z', '1.1.1.1', 'inicio')$$), '42501', 'visitante não conta tentativa');
SELECT is(pg_temp.como('authenticated', $$SELECT public.tentativa_de_entrada('x@y.z', '1.1.1.1', 'inicio')$$), '42501', 'nem quem já entrou');
SELECT is(pg_temp.como('anon', $$SELECT public.r2top5_registra_tentativa_falha('x@y.z', '1.1.1.1', 'x')$$), '42501', 'o registro antigo também fechou');
SELECT is(pg_temp.como('anon', $$SELECT public.is_user_locked('x@y.z')$$), '42501', 'visitante não consulta a conta dos outros');

SELECT * FROM finish();
ROLLBACK;
