-- ============================================================
-- pgTAP: quem aprova vê o nome de quem pediu (migration 20261229170400)
--   psql "$DATABASE_URL" -f supabase/tests/sql/quem_pediu_aprovacao.test.sql
-- Cada passo roda como a API roda.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(18);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS ana, gen_random_uuid() AS dora, gen_random_uuid() AS otto, gen_random_uuid() AS fora, gen_random_uuid() AS carla, gen_random_uuid() AS rita,
  gen_random_uuid() AS empresa, gen_random_uuid() AS outra;
CREATE TEMP TABLE _p AS SELECT e.key AS nome, e.value::uuid AS id FROM _fx f, jsonb_each_text(to_jsonb(f) - 'empresa' - 'outra') e;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, carla, '_t quem pediu', '11444777000161' FROM _fx UNION ALL SELECT outra, fora, '_t outra', '22555888000172' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, CASE p.nome WHEN 'fora' THEN outra ELSE empresa END, 'financeiro', true FROM _p p, _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
-- Num banco vazio, a primeira empresa vira a padrão e todos entram nela.
UPDATE public.user_empresas u SET ativo = false FROM _fx WHERE u.user_id = fora AND u.empresa_id <> outra;
INSERT INTO public.profiles (id, user_id, email, full_name) SELECT id, id, nome || '@teste.invalid', '_t ' || nome FROM _p ON CONFLICT (id) DO UPDATE SET full_name = excluded.full_name;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT ana, 'analista_financeiro' FROM _fx UNION ALL SELECT dora, 'diretora_financeira' FROM _fx UNION ALL SELECT fora, 'diretora_financeira' FROM _fx;
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT id::text FROM _p WHERE nome = p_quem), ''); v_papel text := CASE p_quem WHEN 'anon' THEN 'anon' ELSE 'authenticated' END;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_papel, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', v_papel)::text, true);
  EXECUTE 'SET LOCAL ROLE ' || v_papel;
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
END $$;
CREATE TEMP TABLE _s (nome text PRIMARY KEY, conta uuid DEFAULT gen_random_uuid(), id uuid DEFAULT gen_random_uuid());
INSERT INTO _s (nome) VALUES ('pequena'), ('grande');
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_nome, user_id)
SELECT s.conta, '_t ' || s.nome, CASE s.nome WHEN 'pequena' THEN 900 ELSE 8000 END, CASE s.nome WHEN 'pequena' THEN DATE '2031-01-10' ELSE DATE '2031-06-10' END, 'pendente', empresa, '_t Fornecedor ' || s.nome, carla FROM _s s, _fx;
INSERT INTO public.solicitacoes_aprovacao (id, conta_pagar_id, user_id, solicitado_por, status) SELECT s.id, s.conta, carla, carla, 'pendente' FROM _s s, _fx;
CREATE FUNCTION pg_temp.ve(p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(pg_temp.api(p_quem, format('SELECT string_agg(s.nome || '' '' || q.nome, '', '' ORDER BY s.nome) FROM public.quem_pediu_aprovacao(%L::uuid[]) q JOIN (VALUES (''pequena'', %L::uuid), (''grande'', %L::uuid)) s(nome, id) ON s.id = q.solicitacao_id',
    (SELECT array_agg(id) FROM _s), (SELECT id FROM _s WHERE nome = 'pequena'), (SELECT id FROM _s WHERE nome = 'grande'))), 'nada') $$;

SELECT is(pg_temp.ve('dora'), 'grande _t carla, pequena _t carla', 'a Diretora vê quem pediu nas duas');
SELECT is(pg_temp.ve('ana'), 'pequena _t carla', 'a analista vê só no pedido que pode aprovar');
SELECT is(pg_temp.ve('otto'), 'nada', 'quem é do Financeiro e não aprova, não vê por aqui');
SELECT is(pg_temp.ve('carla'), 'nada', 'quem pediu também não');
SELECT is(pg_temp.ve('fora'), 'nada', 'aprovador de outra empresa não vê');
SELECT is(pg_temp.ve('anon'), 'permission denied for function quem_pediu_aprovacao', 'sem login, a função não abre');
SELECT is(pg_temp.api('dora', format('SELECT count(*)::text FROM public.profiles WHERE id = %L', (SELECT carla FROM _fx))), '0', 'e o cadastro da pessoa continua fechado');
SELECT is(pg_temp.api('dora', 'SELECT count(*)::text FROM public.quem_pediu_aprovacao(NULL)'), '0', 'sem lista, nada volta');
-- O substituto só vê o pedido em que está substituindo (20261229180100).
UPDATE public.papeis_alcada_pagamento SET ativo = false WHERE user_id = (SELECT fora FROM _fx);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT otto, 'substituto_diretora' FROM _fx UNION ALL SELECT ana, 'substituto_diretora' FROM _fx UNION ALL SELECT rita, 'substituto_reserva' FROM _fx;
SELECT is(pg_temp.ve('otto'), 'nada', 'com a Diretora em serviço, o substituto não vê');
SELECT is(pg_temp.ve('ana'), 'pequena _t carla', 'nem a analista passa a ver o pedido grande por também ser substituta');
SELECT is(pg_temp.api('dora', 'SELECT (public.marcar_ausencia_alcada((now() AT TIME ZONE ''America/Sao_Paulo'')::date, (now() AT TIME ZONE ''America/Sao_Paulo'')::date, ''consulta'') IS NOT NULL)::text'), 'true', 'a Diretora marca que está fora hoje');
SELECT is(pg_temp.ve('otto'), 'grande _t carla, pequena _t carla', 'com ela fora, o substituto vê quem pediu');
SELECT is(pg_temp.ve('rita'), 'nada', 'a reserva, que não foi chamada, não vê');
SELECT pg_temp.api('dora', 'SELECT public.encerrar_ausencia_alcada((SELECT id FROM public.ausencias_alcada WHERE encerrada_em IS NULL LIMIT 1))');
SELECT is(pg_temp.ve('otto'), 'nada', 'ela voltou: o substituto deixa de ver');
UPDATE public.user_roles SET is_active = false WHERE user_id = (SELECT dora FROM _fx);
SELECT is(pg_temp.ve('dora'), 'nada', 'quem perdeu o acesso ao Financeiro deixa de ver, mesmo ainda na alçada');
UPDATE public.user_roles SET is_active = true WHERE user_id = (SELECT dora FROM _fx);
SELECT is(pg_temp.ve('dora'), 'grande _t carla, pequena _t carla', 'com o acesso de volta, vê');
UPDATE public.papeis_alcada_pagamento SET ativo = false WHERE user_id = (SELECT dora FROM _fx);
SELECT is(pg_temp.ve('dora'), 'nada', 'papel desativado deixa de ver');
SELECT is((SELECT array_agg(parameter_name::text ORDER BY ordinal_position) FROM information_schema.parameters WHERE specific_schema = 'public' AND specific_name LIKE 'quem_pediu_aprovacao%' AND parameter_mode = 'OUT'),
          ARRAY['solicitacao_id', 'nome'], 'só o nome sai: sem e-mail e sem o identificador da pessoa');

SELECT * FROM finish();
ROLLBACK;
