-- pgTAP: acordo cancelado devolve o titulo para a cobranca
-- (migration 20270101110000_acordo_cancelado_volta_a_cobrar.sql)
--   psql "$DATABASE_URL" -f supabase/tests/sql/acordo_cancelado_volta_a_cobrar.test.sql
-- Postgres descartavel, dentro de BEGIN/ROLLBACK.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(15);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS usuario, gen_random_uuid() AS empresa, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _t (nome text PRIMARY KEY, titulo uuid DEFAULT gen_random_uuid(), acordo uuid);
GRANT ALL ON _fx, _t TO PUBLIC;
INSERT INTO auth.users (id, email) SELECT usuario, usuario::text || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, usuario, '_t acordo', '11444777000161' FROM _fx;
DELETE FROM public.user_roles r USING _fx WHERE r.user_id = usuario;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT usuario, 'financeiro', true FROM _fx;
DELETE FROM public.user_empresas u USING _fx WHERE u.user_id = usuario;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT usuario, empresa, 'financeiro', true FROM _fx;

-- Roda como a tela roda: papel authenticated, com RLS e gatilhos valendo.
CREATE FUNCTION pg_temp.api(p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_uid text := (SELECT usuario::text FROM _fx); v_n int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql; GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok ' || v_n;
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.acordo(p_nome text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_r text; v_titulo uuid;
BEGIN
  INSERT INTO _t (nome) VALUES (p_nome) ON CONFLICT DO NOTHING;
  SELECT titulo INTO v_titulo FROM _t WHERE nome = p_nome;
  INSERT INTO public.contas_receber (id, descricao, valor, data_vencimento, empresa_id)
  SELECT v_titulo, '_t ' || p_nome, 300, hoje, empresa FROM _fx ON CONFLICT DO NOTHING;
  v_r := pg_temp.api(format('SELECT public.criar_acordo_parcelamento(%L::jsonb)', (SELECT jsonb_build_object(
    'empresa_id', empresa, 'cliente_nome', '_t ' || p_nome, 'valor_original', 300, 'valor_total_acordo', 300, 'numero_parcelas', 1,
    'valor_parcela', 300, 'data_primeiro_vencimento', hoje, 'dia_vencimento', 10, 'contas_receber_ids', jsonb_build_array(v_titulo),
    'parcelas', jsonb_build_array(jsonb_build_object('numero_parcela', 1, 'valor', 300, 'data_vencimento', hoje))) FROM _fx)));
  UPDATE _t SET acordo = (SELECT a.id FROM public.acordos_parcelamento a WHERE v_titulo = ANY (a.contas_receber_ids) AND a.status = 'ativo' LIMIT 1) WHERE nome = p_nome;
  RETURN v_r;
END $$;
CREATE FUNCTION pg_temp.cancela(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(format('UPDATE public.acordos_parcelamento SET status = ''cancelado'' WHERE id = %L', acordo)) FROM _t WHERE nome = p_nome $$;
-- O mesmo UPDATE que useAcordosParcelamento envia.
CREATE FUNCTION pg_temp.devolve(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(format('UPDATE public.contas_receber SET status = ''pendente'' WHERE id = %L AND status = ''em_acordo''', titulo)) FROM _t WHERE nome = p_nome $$;
CREATE FUNCTION pg_temp.status(p_nome text) RETURNS text LANGUAGE sql AS $$
  SELECT c.status::text || ' ' || COALESCE(c.valor_recebido, 0)::numeric(12,2) FROM public.contas_receber c JOIN _t ON _t.titulo = c.id WHERE nome = p_nome $$;

SELECT is(pg_temp.acordo('A'), 'ok 1', 'acordo criado');
SELECT is(pg_temp.status('A'), 'em_acordo 0.00', 'titulo em acordo');
SELECT matches(pg_temp.devolve('A'), '^42501 Transicao de status invalida', 'acordo ativo segura o titulo');
SELECT is(pg_temp.cancela('A'), 'ok 1', 'acordo cancelado');
SELECT is(pg_temp.devolve('A') || ' / ' || pg_temp.status('A'), 'ok 1 / pendente 0.00', 'cancelado: titulo volta para a cobranca');

-- Titulo renegociado: o acordo antigo cancelado nao libera o que o novo segura.
SELECT is(pg_temp.acordo('A'), 'ok 1', 'segundo acordo do mesmo titulo');
SELECT matches(pg_temp.devolve('A'), '^42501', 'acordo novo ativo continua segurando');

-- Parcela paga e depois acordo desfeito.
SELECT is(pg_temp.acordo('B'), 'ok 1', 'acordo com parcela paga');
SELECT is(pg_temp.api(format('SELECT public.registrar_recebimento_titulo(%L, 100, NULL, NULL, ''_t'', NULL, ''acordo:parcela:_t'')', titulo)), 'ok 1', 'parcela entra no caixa') FROM _t WHERE nome = 'B';
SELECT is(pg_temp.status('B'), 'em_acordo 100.00', 'recebido no titulo, acordo continua');
SELECT is(pg_temp.cancela('B') || ' / ' || pg_temp.devolve('B') || ' / ' || pg_temp.status('B'), 'ok 1 / ok 1 / parcial 100.00', 'volta como parcial: so o saldo e cobrado');

-- Quitacao, como a tela faz na ultima parcela.
SELECT is(pg_temp.acordo('C'), 'ok 1', 'acordo a quitar');
SELECT is(pg_temp.api(format('SELECT public.registrar_recebimento_titulo(%L, 240, NULL, NULL, ''_t'', NULL, ''acordo:parcela:_c'')', titulo))
       || ' / ' || pg_temp.api(format('UPDATE public.contas_receber SET status = ''pago'', data_recebimento = %L WHERE id = %L AND status = ''em_acordo''', hoje, titulo))
       || ' / ' || pg_temp.status('C'), 'ok 1 / ok 1 / pago 240.00', 'com desconto: pago pelo que entrou no caixa') FROM _t, _fx WHERE nome = 'C';
-- Repetir a mesma parcela (falha no meio, clique repetido) nao lanca de novo.
SELECT is(pg_temp.api(format('SELECT public.registrar_recebimento_titulo(%L, 240, NULL, NULL, ''_t'', NULL, ''acordo:parcela:_c'')', titulo)), 'ok 1', 'parcela repetida: aceita sem erro') FROM _t WHERE nome = 'C';
SELECT is((SELECT count(*) || ' ' || sum(valor)::numeric(12,2) FROM public.movimentacoes m JOIN _t ON _t.titulo = m.conta_receber_id WHERE nome = 'C'), '1 240.00', 'um lancamento so no caixa');

SELECT * FROM finish();
ROLLBACK;
