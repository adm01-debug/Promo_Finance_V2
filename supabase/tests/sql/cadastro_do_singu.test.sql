-- ============================================================
-- pgTAP: cadastro e chave PIX que vêm do Singu (migration 20261229170300, parte B)
--   psql "$DATABASE_URL" -f supabase/tests/sql/cadastro_do_singu.test.sql
-- Os eventos entram pela caixa de entrada, como em produção. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(50);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS fin, gen_random_uuid() AS adm, gen_random_uuid() AS empresa, gen_random_uuid() AS outra,
  gen_random_uuid() AS s1, gen_random_uuid() AS s2, gen_random_uuid() AS k1, gen_random_uuid() AS k2, gen_random_uuid() AS k3;
INSERT INTO auth.users (id, email) SELECT u, u || '@teste.invalid' FROM _fx, LATERAL (VALUES (fin), (adm)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, adm, '_t singu', '11444777000161' FROM _fx UNION ALL SELECT outra, adm, '_t singu 2', '11222333000181' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT u, e, r::public.app_role, true
  FROM _fx, LATERAL (VALUES (fin, empresa, 'financeiro'), (fin, outra, 'financeiro'), (adm, empresa, 'admin'), (adm, outra, 'admin')) v(u, e, r)
ON CONFLICT (user_id, empresa_id) DO UPDATE SET role = EXCLUDED.role, ativo = true;
DELETE FROM public.user_roles WHERE user_id IN (SELECT fin FROM _fx UNION SELECT adm FROM _fx);
INSERT INTO public.user_roles (user_id, role, is_active) SELECT fin, 'financeiro'::public.app_role, true FROM _fx UNION ALL SELECT adm, 'admin'::public.app_role, true FROM _fx;
-- Um comando como a API executa. Devolve "ok <linhas>" ou a mensagem da recusa.
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_uid  text := CASE p_quem WHEN 'servico' THEN '' ELSE (SELECT to_jsonb(f) ->> p_quem FROM _fx f) END;
  v_role text := CASE p_quem WHEN 'servico' THEN 'service_role' ELSE 'authenticated' END;
  v_n int;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_role, true),
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok ' || v_n;
EXCEPTION WHEN OTHERS THEN
  RETURN SQLERRM;
END $$;


CREATE TEMP TABLE _v (j jsonb); GRANT ALL ON _v TO authenticated;
CREATE FUNCTION pg_temp.valor(p_quem text, p_sql text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN
  DELETE FROM _v; r := pg_temp.api(p_quem, 'INSERT INTO _v SELECT to_jsonb(' || p_sql || ')');
  RETURN CASE WHEN r = 'ok 1' THEN (SELECT j FROM _v) ELSE to_jsonb(r) END;
END $$;
CREATE FUNCTION pg_temp.evento(p_tipo text, p_ids jsonb, p_dados jsonb, p_origem text DEFAULT 'singu') RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); BEGIN
  PERFORM public.eventos_receber(v, p_tipo, p_origem, now(), p_ids, p_dados);
  RETURN COALESCE((SELECT e.erro FROM public.evento_inbox_erros e WHERE e.evento_id = v AND e.resolvido_em IS NULL), 'ok');
END $$;
CREATE FUNCTION pg_temp.empresa(p_id uuid, p_versao int, p_nome text, p_extra jsonb DEFAULT '{}', p_tipo text DEFAULT 'empresa.atualizada', p_origem text DEFAULT 'singu') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.evento(p_tipo, jsonb_build_object('singu_empresa_id', p_id), jsonb_build_object('nome_crm', p_nome, 'razao_social', p_nome, 'versao_registro', p_versao,
    'cnpj', '33000167000101', 'e_fornecedor', true, 'e_cliente', false, 'e_transportadora', false, 'campos_alterados', '[]'::jsonb) || p_extra, p_origem) $$;
CREATE FUNCTION pg_temp.chave(p_tipo text, p_emp uuid, p_chave uuid, p_extra jsonb DEFAULT '{}') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.evento('fornecedor.chave_pix.' || p_tipo, jsonb_build_object('singu_fornecedor_id', p_emp, 'singu_chave_pix_id', p_chave),
    jsonb_build_object('cnpj', '33000167000101', 'titular_documento', '33.000.167/0001-01', 'pix_tipo', 'cnpj', 'tipo_chave', 'CNPJ', 'chave_pix', '33000167000101', 'status', p_tipo,
      'cadastrada_em', now() - interval '3 days', 'liberada_em', now() - interval '2 days', 'video_validacao_ref', 'gravacao/1', 'gravacao_plataforma', 'google_meet', 'gravacao_realizada_em', now(),
      'gravacao_registrada_por', gen_random_uuid(), 'validada_por', gen_random_uuid(), 'validada_em', now(), 'bloqueada_em', now(), 'motivo_bloqueio', 'troca de conta') || p_extra) $$;
CREATE FUNCTION pg_temp.espelho(p uuid) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(papel || ':' || nome || ':' || ativo, ',' ORDER BY papel) FROM public.espelho_empresas WHERE source_id = p $$;
CREATE FUNCTION pg_temp.pix(p_forn uuid) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(status || ':' || chave_pix, ',' ORDER BY status DESC, cadastrada_em, chave_pix) FROM public.fornecedor_chaves_pix WHERE fornecedor_id = p_forn $$;

-- 1. Cadastro de empresa ----------------------------------------------------------------------------
SELECT is(pg_temp.empresa(s1, 1, 'Tintas Alfa', '{}', 'empresa.criada'), 'ok', 'empresa criada é recebida') FROM _fx;
SELECT is(pg_temp.espelho(s1), 'fornecedor:Tintas Alfa:true', 'só o papel que ela tem') FROM _fx;
SELECT is(pg_temp.valor('fin', format('public.buscar_fornecedor_do_singu(%L, ''tintas'')', empresa)) ->> 'recebido', 'true', 'a lista de fornecedores deixa de estar vazia') FROM _fx;
SELECT is(pg_temp.empresa(s1, 3, 'Tintas Alfa Nova', '{"e_cliente": true}'), 'ok', 'atualização') FROM _fx;
SELECT is(pg_temp.empresa(s1, 2, 'Nome Velho'), 'ok', 'versão antiga que chega depois') FROM _fx;
SELECT is(pg_temp.espelho(s1), 'cliente:Tintas Alfa Nova:true,fornecedor:Tintas Alfa Nova:true', 'é ignorada') FROM _fx;
SELECT is(pg_temp.empresa(s2, 5, 'Fora de Ordem', '{"e_fornecedor": false}'), 'ok', 'empresa sem papel nenhum') FROM _fx;
SELECT is(pg_temp.empresa(s2, 4, 'Fora de Ordem', '{}', 'empresa.criada'), 'ok', 'e a criação dela, atrasada') FROM _fx;
SELECT is(pg_temp.espelho(s2), NULL, 'não ressuscita o papel') FROM _fx;
SELECT is(pg_temp.empresa(s1, 4, 'Tintas Alfa Nova', '{"e_cliente": false}'), 'ok', 'deixou de ser cliente') FROM _fx;
SELECT is(pg_temp.espelho(s1), 'cliente:Tintas Alfa Nova:false,fornecedor:Tintas Alfa Nova:true', 'a linha fica inativa, não some') FROM _fx;
SELECT matches(pg_temp.empresa(s1, 9, 'X', '{}', 'empresa.atualizada', 'supply'), 'origem não aceita', 'só o Singu manda cadastro') FROM _fx;
SELECT matches(pg_temp.evento('empresa.atualizada', '{}', '{"nome_crm": "x", "versao_registro": 1}'), 'sem singu_empresa_id', 'evento sem identificação vira erro visível');

-- 2. Fornecedor ligado acompanha o Singu ------------------------------------------------------------------
CREATE TEMP TABLE _f AS SELECT (pg_temp.valor('fin', format('public.usar_fornecedor_do_singu(%L, %L)', empresa, s1)) #>> '{}')::uuid AS a,
  (pg_temp.valor('fin', format('public.usar_fornecedor_do_singu(%L, %L)', outra, s1)) #>> '{}')::uuid AS b FROM _fx;
SELECT isnt((SELECT a FROM _f), (SELECT b FROM _f), 'uma referência por empresa do grupo');
SELECT is(pg_temp.empresa(s1, 5, 'Tintas Beta SA', '{"nome_fantasia": "Beta"}'), 'ok', 'o Singu muda o nome') FROM _fx;
SELECT is((SELECT string_agg(razao_social || '/' || nome_fantasia, ',') FROM public.fornecedores, _f WHERE id IN (a, b)), 'Tintas Beta SA/Beta,Tintas Beta SA/Beta', 'e as duas referências acompanham');
SELECT is(pg_temp.api('fin', format('UPDATE public.fornecedores SET razao_social = ''Outro'' WHERE id = %L', a)), 'Nome e CNPJ deste fornecedor são do Singu: corrija lá', 'aqui ninguém edita') FROM _f;
SELECT is(pg_temp.api('adm', format('UPDATE public.fornecedores SET cnpj = ''1'' WHERE id = %L', a)), 'Nome e CNPJ deste fornecedor são do Singu: corrija lá', 'nem o administrador') FROM _f;
SELECT matches(pg_temp.api('fin', format('UPDATE public.fornecedores SET nome = ''Apelido'', cnpj_cpf = ''1'' WHERE id = %L', a)), 'são do Singu: corrija lá|can only be updated to DEFAULT', 'nem pelos campos de apoio') FROM _f;
SELECT is(pg_temp.api('fin', format('UPDATE public.fornecedores SET singu_empresa_id = NULL WHERE id = %L', a)), 'O vínculo com o Singu é feito ao escolher o fornecedor na lista', 'nem desliga o vínculo') FROM _f;
SELECT is(pg_temp.api('fin', format('UPDATE public.fornecedores SET observacoes = ''entrega às terças'' WHERE id = %L', a)), 'ok 1', 'o que é daqui continua editável') FROM _f;
SELECT is(pg_temp.api('adm', 'INSERT INTO public.espelho_empresas (source_id, papel, nome) VALUES (gen_random_uuid(), ''fornecedor'', ''Fantasma'')'), 'permission denied for table espelho_empresas', 'nem se cria fornecedor no espelho');
INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id) SELECT '_t outro cadastro', '60746948000112', empresa FROM _fx;
SELECT is(pg_temp.empresa(s1, 6, 'Tintas Beta SA', '{"cnpj": "60746948000112"}'), 'ok', 'CNPJ que outro fornecedor já usa') FROM _fx;
SELECT is((SELECT cnpj FROM public.fornecedores, _f WHERE id = a) || ' ' || (SELECT cnpj FROM public.fornecedores, _f WHERE id = b), '33000167000101 60746948000112', 'não duplica: troca só onde está livre');
SELECT is(pg_temp.empresa(s1, 7, 'Tintas Beta SA', '{"removida_em": "2026-12-27T10:00:00Z"}'), 'ok', 'excluída no Singu') FROM _fx;
SELECT is(pg_temp.espelho(s1) || ' ' || (SELECT string_agg(ativo::text, ',') FROM public.fornecedores, _f WHERE id IN (a, b)), 'cliente:Tintas Beta SA:false,fornecedor:Tintas Beta SA:false false,false', 'fica inativa aqui, sem apagar') FROM _fx;

-- 3. Chave PIX ----------------------------------------------------------------------------------------------
SELECT is(pg_temp.chave('validada', s1, k1), 'ok', 'chave validada no Singu') FROM _fx;
SELECT is(pg_temp.pix(a) || ' ' || pg_temp.pix(b), 'validada:33000167000101 validada:33000167000101', 'vale para o fornecedor nas duas empresas') FROM _f;
SELECT is(pg_temp.chave('validada', s1, k2, jsonb_build_object('chave_pix', 'nova@x.com', 'tipo_chave', 'EMAIL', 'validada_em', now() + interval '1 minute')), 'ok', 'chave nova') FROM _fx;
SELECT is(pg_temp.pix(a), 'validada:nova@x.com,revogada:33000167000101', 'substitui a anterior') FROM _f;
SELECT is(pg_temp.chave('bloqueada', s1, k2, '{"chave_pix": "nova@x.com", "tipo_chave": "EMAIL"}'), 'ok', 'bloqueio') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.fornecedor_chaves_pix, _f WHERE fornecedor_id = a AND chave_pix = 'nova@x.com' AND status <> 'revogada'), 0, 'a chave bloqueada não paga mais');
SELECT is(pg_temp.pix(a), 'revogada:33000167000101,revogada:nova@x.com', 'e a chave antiga não volta: fica sem chave até nova validação') FROM _f;
SELECT is(pg_temp.chave('bloqueada', s1, k3, '{"chave_pix": "z@x.com", "tipo_chave": "EMAIL", "titular_documento": null}') || pg_temp.chave('validada', s1, k3, jsonb_build_object('chave_pix', 'z@x.com', 'tipo_chave', 'EMAIL', 'validada_em', now() + interval '2 minutes')), 'okok', 'bloqueio que chega antes da validação') FROM _fx;
SELECT is((SELECT count(*)::int FROM public.fornecedor_chaves_pix, _f WHERE fornecedor_id = a AND chave_pix = 'z@x.com'), 0, 'é final: a chave nunca entra');
SELECT is(pg_temp.api('fin', format('SELECT public.cadastrar_chave_pix_fornecedor(%L, ''x@x.com'', ''EMAIL'', ''33000167000101'')', a)), 'A chave PIX deste fornecedor é cadastrada e validada no Singu', 'aqui não se cadastra chave de fornecedor do Singu') FROM _f;
SELECT matches(pg_temp.chave('validada', s1, gen_random_uuid(), '{"video_validacao_ref": null}'), 'sem titular, gravação', 'validação sem gravação é recusada') FROM _fx;
SELECT is(pg_temp.chave('validada', s2, gen_random_uuid(), '{"cnpj": "60746948000112"}'), 'ok', 'chave de fornecedor ainda não ligado') FROM _fx;
SELECT pg_temp.empresa(s2, 6, 'Embalagens Gama', '{"cnpj": "44555666000181"}') FROM _fx;
SELECT is(pg_temp.pix((pg_temp.valor('fin', format('public.usar_fornecedor_do_singu(%L, %L)', empresa, s2)) #>> '{}')::uuid), 'validada:33000167000101', 'entra quando a pessoa escolhe o fornecedor') FROM _fx;
-- O fornecedor já tinha aqui, digitada de outro jeito, a mesma chave que o Singu bloqueia.
CREATE TEMP TABLE _l AS SELECT gen_random_uuid() AS f1, gen_random_uuid() AS f2, gen_random_uuid() AS s3, gen_random_uuid() AS s4, gen_random_uuid() AS k5;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT f1, '_t local 1', '04252011000110', empresa FROM _l, _fx UNION ALL SELECT f2, '_t local 2', '61695227000193', empresa FROM _l, _fx;
INSERT INTO public.fornecedor_chaves_pix (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, status, cadastrada_por, video_validacao_ref, validada_por, validada_em)
SELECT empresa, f1, c, t, '04252011000110', 'validada', fin, 'v/1', adm, now() FROM _l, _fx, (VALUES ('(11) 98888-7777', 'PHONE')) v(c, t);
UPDATE public.fornecedores SET singu_empresa_id = s3 FROM _l WHERE id = f1;
SELECT is(pg_temp.chave('bloqueada', s3, gen_random_uuid(), '{"chave_pix": "outra@x.com", "tipo_chave": "EMAIL"}') || ' ' || pg_temp.pix(f1), 'ok validada:(11) 98888-7777', 'o Singu bloqueia outra chave: a daqui segue') FROM _l;
SELECT is(pg_temp.chave('bloqueada', s3, gen_random_uuid(), '{"chave_pix": "+5511988887777", "tipo_chave": "PHONE"}'), 'ok', 'o Singu bloqueia a mesma chave, escrita de outro jeito') FROM _l;
SELECT is((SELECT status || ' ' || motivo_revogacao FROM public.fornecedor_chaves_pix, _l WHERE fornecedor_id = f1), 'revogada Bloqueada no Singu: troca de conta', 'a daqui também para, com o motivo') FROM _l;
SELECT is(pg_temp.chave('validada', s3, k5, jsonb_build_object('chave_pix', '11988887777', 'tipo_chave', 'PHONE', 'validada_em', now() - interval '1 day')), 'ok', 'validação anterior ao bloqueio, com outro número de registro') FROM _l;
SELECT is((SELECT count(*)::int FROM public.fornecedor_chaves_pix, _l WHERE fornecedor_id = f1 AND tipo_chave = 'PHONE' AND status = 'validada'), 0, 'não ressuscita a chave bloqueada');
SELECT is(pg_temp.chave('validada', s3, gen_random_uuid(), jsonb_build_object('chave_pix', '11988887777', 'tipo_chave', 'PHONE', 'validada_em', now() + interval '1 day')), 'ok', 'validada de novo depois do bloqueio') FROM _l;
SELECT is((SELECT string_agg(tipo_chave || ':' || chave_pix, ',') FROM public.fornecedor_chaves_pix, _l WHERE fornecedor_id = f1 AND status = 'validada'), 'PHONE:11988887777', 'volta a valer');
SELECT is(pg_temp.chave('validada', s4, gen_random_uuid(), '{"chave_pix": "12.abc.345/01de-35", "tipo_chave": "CNPJ", "titular_documento": "12.abc.345/01de-35"}'), 'ok', 'CNPJ com letras é aceito') FROM _l;
UPDATE public.fornecedores SET singu_empresa_id = s4 FROM _l WHERE id = f2;
SELECT is((SELECT titular_documento || ' ' || status FROM public.fornecedor_chaves_pix, _l WHERE fornecedor_id = f2), '12ABC34501DE35 validada', 'e chega inteiro ao fornecedor');
SELECT matches(pg_temp.chave('validada', s4, gen_random_uuid(), '{"titular_documento": "123"}'), 'sem titular', 'titular incompleto continua recusado') FROM _l;
SELECT is(pg_temp.api('fin', 'SELECT 1 FROM private.singu_chaves_pix'), 'permission denied for table singu_chaves_pix', 'as chaves guardadas não são lidas pela API');

SELECT * FROM finish();
ROLLBACK;
