-- ============================================================
-- pgTAP: registro operacional e porta de indicadores
-- (migrations 20261229194000 e 20261229200000)
--
-- Cada passo roda como a API roda: papel `authenticated`, com RLS e permissões valendo.
--   psql "$DATABASE_URL" -f supabase/tests/sql/registro_operacional.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(43);

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS financeiro, gen_random_uuid() AS operacional, gen_random_uuid() AS visualizador, gen_random_uuid() AS sem_papel,
       gen_random_uuid() AS admin_outra, gen_random_uuid() AS empresa, gen_random_uuid() AS outra, gen_random_uuid() AS reg, gen_random_uuid() AS da_outra,
       (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP VIEW _p AS SELECT nome, id, emp FROM _fx, LATERAL (VALUES ('financeiro', financeiro, empresa), ('operacional', operacional, empresa),
  ('visualizador', visualizador, empresa), ('sem_papel', sem_papel, empresa), ('admin_outra', admin_outra, outra)) v(nome, id, emp);
GRANT SELECT ON _fx, _p TO PUBLIC;
INSERT INTO auth.users (id, email) SELECT id, id::text || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, financeiro, '_t um', '11444777000161' FROM _fx UNION ALL SELECT outra, admin_outra, '_t dois', '22555888000172' FROM _fx;
DELETE FROM public.user_empresas u USING _p WHERE u.user_id = _p.id;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT id, emp, 'financeiro', true FROM _p;
DELETE FROM public.user_roles r USING _p WHERE r.user_id = _p.id;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT id, (CASE nome WHEN 'admin_outra' THEN 'admin' ELSE nome END)::public.app_role, true FROM _p WHERE nome <> 'sem_papel';

-- Um comando como a API executa: "ok <linhas>" ou o código da recusa.
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_uid text := (SELECT id::text FROM _p WHERE nome = p_quem); v_n int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok ' || v_n;
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END $$;

INSERT INTO public.registro_operacional (id, empresa_id, tipo, titulo) SELECT reg, empresa, 'teste', '_t' FROM _fx UNION ALL SELECT da_outra, outra, 'teste', '_t outra' FROM _fx;

-- Quem publica e quem chama a conta: só o servidor.
SELECT ok(NOT has_function_privilege(r, f, 'EXECUTE'), r || ' não chama ' || split_part(f, '(', 1))
  FROM unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['public.registro_operacional_publicar(text,text,jsonb,jsonb,text)', 'public.registro_operacional_carimba()',
       'public.registro_operacional_evento_carimba()', 'public.indicadores_360_finance(text)']) f;
SELECT ok(has_function_privilege('service_role', 'public.registro_operacional_publicar(text,text,jsonb,jsonb,text)', 'EXECUTE')
      AND has_function_privilege('service_role', 'public.indicadores_360_finance(text)', 'EXECUTE'), 'o servidor chama as duas');
SELECT is(pg_temp.api('financeiro', $q$SELECT public.registro_operacional_publicar('pagamento.efetuado', 'finance', '{}', '{}', '_t')$q$), '42501', 'pessoa logada não publica no barramento');

-- Ler e gravar.
SELECT is(pg_temp.api(q, 'SELECT 1 FROM public.registro_operacional'), 'ok 1', q || ' lê só o da empresa dele') FROM unnest(ARRAY['financeiro', 'visualizador', 'admin_outra']) q;
SELECT is(pg_temp.api(q, format('INSERT INTO public.registro_operacional (empresa_id, tipo, titulo) VALUES (%L, ''teste'', ''de '' || %L)', empresa, q)), 'ok 1', q || ' cria registro')
  FROM _fx, unnest(ARRAY['financeiro', 'operacional']) q;
SELECT is(pg_temp.api(q, format('INSERT INTO public.registro_operacional (empresa_id, tipo, titulo) VALUES (%L, ''teste'', ''x'')', empresa)), '42501', q || ' não cria registro')
  FROM _fx, unnest(ARRAY['visualizador', 'sem_papel', 'admin_outra']) q;
SELECT is(pg_temp.api(q, 'UPDATE public.registro_operacional SET titulo = titulo'), 'ok 0', q || ' não muda registro') FROM unnest(ARRAY['visualizador', 'sem_papel']) q;
SELECT is(pg_temp.api(q, 'DELETE FROM public.registro_operacional'), '42501', q || ' não apaga registro') FROM unnest(ARRAY['financeiro', 'visualizador', 'admin_outra']) q;
SELECT is(pg_temp.api('financeiro', c), '42501', 'trilha não se altera nem se apaga: ' || c)
  FROM unnest(ARRAY['UPDATE public.registro_operacional_eventos SET mensagem = ''x''', 'DELETE FROM public.registro_operacional_eventos', 'TRUNCATE public.registro_operacional']) c;

-- O autor é de quem grava, mesmo quando a pessoa informa outro.
SELECT is(pg_temp.api('operacional', format('INSERT INTO public.registro_operacional_eventos (registro_id, tipo, mensagem, autor_id, criado_em) VALUES (%L, ''comentario'', ''_t'', %L, ''2020-01-01'')', reg, financeiro)), 'ok 1', 'operacional comenta') FROM _fx;
SELECT is((SELECT autor_id FROM public.registro_operacional_eventos WHERE mensagem = '_t'), (SELECT operacional FROM _fx), 'autor da trilha é quem gravou');
SELECT ok((SELECT criado_em > now() - interval '1 minute' FROM public.registro_operacional_eventos WHERE mensagem = '_t'), 'e a data é a do banco');
SELECT is(pg_temp.api('operacional', format('UPDATE public.registro_operacional SET criado_por = %L, titulo = ''novo'' WHERE titulo = ''de operacional''', financeiro)), 'ok 1', 'operacional muda o registro que criou') FROM _fx;
SELECT is((SELECT criado_por FROM public.registro_operacional WHERE titulo = 'novo'), (SELECT operacional FROM _fx), 'sem trocar o autor');

-- Chave e data de estreia: só o servidor grava.
SELECT is(pg_temp.api('admin_outra', c), '42501', 'administrador não grava: ' || left(c, 60))
  FROM unnest(ARRAY[$q$INSERT INTO public.indicadores_chaves_leitura (consumidor, chave_hash, chave_prefixo) VALUES ('_t', '_t', '_t')$q$,
       $q$UPDATE public.indicadores_chaves_leitura SET ativo = true$q$, $q$DELETE FROM public.indicadores_chaves_leitura$q$,
       $q$UPDATE public.indicadores_fonte_config SET data_de_estreia = '2020-01-01'$q$]) c;

-- A conta. `competencia` é texto AAAA-MM em produção e data em banco montado pelas migrations: o teste grava no tipo que achar.
INSERT INTO public.indicadores_chaves_leitura (consumidor, chave_hash, chave_prefixo) VALUES ('_t', '_t hash', '_t');
UPDATE public.indicadores_fonte_config SET data_de_estreia = '2026-01-01' WHERE fonte = 'finance';
SELECT lives_ok(format('INSERT INTO public.apuracoes_tributarias (empresa_id, competencia, ano, mes, cbs_debitos, cbs_creditos) VALUES (%L, %L, %s, %s, %s, 40)', empresa,
         to_char(hoje + m * interval '1 month', 'YYYY-MM') || '-01', EXTRACT(year FROM (hoje + m * interval '1 month'))::int, EXTRACT(month FROM (hoje + m * interval '1 month'))::int,
         100 + m), 'apuração do mês ' || m) FROM _fx, unnest(ARRAY[-1, 0, 1]) m;
SELECT is((SELECT i ->> 'valor' FROM _fx, jsonb_array_elements(public.indicadores_360_finance('_t hash') -> 'itens') i WHERE i ->> 'codigo' = 'P04.F6.I01' AND i #>> '{recorte,empresa}' = empresa::text),
          '60.00', 'CBS do mês soma só a competência corrente');

-- Produção real (bwwbeyolnnzppeuhgkcd, medido em 2026-12-29): 3 apurações com `ano` e `mes`
-- preenchidos; em nenhuma o mês é derivável só de `competencia`. Com o filtro só por
-- `competencia`, o item P04.F6.I01 nunca aparecia. Este caso é o do banco de verdade.
DELETE FROM public.apuracoes_tributarias;
INSERT INTO public.apuracoes_tributarias (empresa_id, competencia, ano, mes, cbs_debitos, cbs_creditos)
SELECT empresa, date_trunc('month', hoje)::date, EXTRACT(year FROM hoje)::int, EXTRACT(month FROM hoje)::int, 100, 40 FROM _fx;
-- `competencia` aponta o mês anterior de propósito: se a função voltasse a ler só a coluna
-- `competencia`, o item cairia no recorte errado e este caso passaria a falhar.
INSERT INTO public.apuracoes_tributarias (empresa_id, competencia, ano, mes, cbs_debitos, cbs_creditos)
SELECT empresa, (date_trunc('month', hoje) - interval '1 month')::date, EXTRACT(year FROM hoje)::int, EXTRACT(month FROM hoje)::int, 100, 40 FROM _fx;
SELECT is((SELECT i ->> 'valor' FROM _fx, jsonb_array_elements(public.indicadores_360_finance('_t hash') -> 'itens') i WHERE i ->> 'codigo' = 'P04.F6.I01' AND i #>> '{recorte,empresa}' = empresa::text),
          '60.00', 'o mes sai de ano/mes, nao de competencia desatualizada');
SELECT is((SELECT count(*) FROM jsonb_array_elements(public.indicadores_360_finance('_t hash') -> 'itens') i WHERE i ->> 'codigo' = 'P04.F6.I01'), 1::bigint,
          'uma linha por empresa, nao uma por apuracao');
SELECT throws_ok($q$SELECT public.indicadores_360_finance('_t errada')$q$, 'P0001', 'chave_invalida', 'chave errada é recusada');
UPDATE public.indicadores_chaves_leitura SET revogada_em = now() WHERE chave_hash = '_t hash';
SELECT throws_ok($q$SELECT public.indicadores_360_finance('_t hash')$q$, 'P0001', 'chave_invalida', 'chave revogada é recusada');

SELECT * FROM finish();
ROLLBACK;
