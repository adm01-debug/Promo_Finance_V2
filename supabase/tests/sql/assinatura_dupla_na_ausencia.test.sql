-- ============================================================
-- pgTAP: assinatura dupla na ausência de quem aprova sozinho, e quem pede não paga
-- (migration 20261229180000_assinatura_dupla_na_ausencia.sql)
--
-- Cada passo roda como a API roda. Pessoas: compras pede; ana é a analista (e substituta);
-- beto é o outro substituto; rita é a reserva; dora é a Diretora; jo é sócio (só na parte 7); otto é do
-- Financeiro, sem papel.
--   psql "$DATABASE_URL" -f supabase/tests/sql/assinatura_dupla_na_ausencia.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(126);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS compras, gen_random_uuid() AS ana, gen_random_uuid() AS beto, gen_random_uuid() AS rita,
  gen_random_uuid() AS dora, gen_random_uuid() AS jo, gen_random_uuid() AS otto, gen_random_uuid() AS empresa, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT e.key AS nome, e.value::uuid AS id FROM _fx f, jsonb_each_text(to_jsonb(f) - 'empresa' - 'hoje') e;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, compras, '_t dupla', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, empresa, 'financeiro', true FROM _p p, _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT id, 'financeiro', true FROM _p ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, user_id, email, full_name) SELECT id, id, nome || '@teste.invalid', nome FROM _p ON CONFLICT (id) DO UPDATE SET full_name = excluded.full_name;
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT ana, 'analista_financeiro' FROM _fx UNION ALL SELECT ana, 'substituto_diretora' FROM _fx UNION ALL SELECT beto, 'substituto_diretora' FROM _fx
UNION ALL SELECT rita, 'substituto_reserva' FROM _fx UNION ALL SELECT dora, 'diretora_financeira' FROM _fx;

CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, OUT r text) LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT id::text FROM _p WHERE nome = p_quem), ''); v_role text := CASE p_quem WHEN 'servico' THEN 'service_role' ELSE 'authenticated' END;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', v_role, true),
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', v_role))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', v_role);
  EXECUTE p_sql INTO r;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
EXCEPTION WHEN OTHERS THEN r := SQLERRM;
END $$;
CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid(), forn uuid DEFAULT gen_random_uuid(), n serial);
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM _c WHERE nome = p $$;
CREATE FUNCTION pg_temp.pede(p text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, user_id, solicitado_por, status) VALUES (%L, %L, %L, ''pendente'') RETURNING ''ok''',
    pg_temp.id(p), (SELECT id FROM _p WHERE nome = p_quem), (SELECT id FROM _p WHERE nome = p_quem))) $$;
-- Conta nova, com fornecedor só dela, e o pedido de aprovação. Quem lança pode não ser quem pede.
CREATE FUNCTION pg_temp.conta(p text, p_valor numeric, p_lanca text DEFAULT 'compras', p_pede text DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
DECLARE c _c%ROWTYPE; r text; BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING * INTO c;
  INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT c.forn, '_t ' || p, lpad((20000000 + c.n)::text, 8, '0') || '000199', empresa FROM _fx;
  r := pg_temp.api(p_lanca, format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento) VALUES (%L, %L, %s, %L, ''pendente'', %L, %L, %L, %L) RETURNING ''ok''',
    c.id, '_t ' || p, p_valor, (SELECT hoje FROM _fx), (SELECT empresa FROM _fx), c.forn, (SELECT id FROM _p WHERE nome = p_lanca), p));
  RETURN r || ' ' || pg_temp.pede(p, COALESCE(p_pede, p_lanca)); END $$;
CREATE FUNCTION pg_temp.assina(p text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT (r ->> ''status'') || '' '' || (r ->> ''assinaturas'') || ''/'' || (r ->> ''quorum'') FROM public.aprovar_solicitacao_pagamento(%L) r',
    (SELECT s.id FROM public.solicitacoes_aprovacao s WHERE s.conta_pagar_id = pg_temp.id(p) ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC LIMIT 1))) $$;
CREATE FUNCTION pg_temp.paga(p text, p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('UPDATE public.contas_pagar SET status = ''pago'', valor_pago = valor WHERE id = %L RETURNING status', pg_temp.id(p))) $$;
CREATE FUNCTION pg_temp.tela(p text, p_quem text, p_campo text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.situacao_aprovacao_conta(%L) ->> %L', pg_temp.id(p), p_campo)) $$;
CREATE FUNCTION pg_temp.podem(p text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE((SELECT string_agg(x ->> 'nome', ', ' ORDER BY x ->> 'nome') FROM jsonb_array_elements(NULLIF(pg_temp.tela(p, 'otto', 'substitutos'), '')::jsonb) x), 'ninguém') $$;

-- 1. Diretora em serviço: nada muda ------------------------------------------------------------------
SELECT is(pg_temp.conta('n1', 8000), 'ok ok', 'conta de R$ 8.000');
SELECT is(pg_temp.assina('n1', 'ana'), 'alcada_insuficiente', 'com a Diretora em serviço, a substituta não assina');
SELECT is(pg_temp.assina('n1', 'beto'), 'alcada_insuficiente', 'nem o outro');
SELECT is(pg_temp.tela('n1', 'otto', 'titular_ausente'), NULL, 'a tela não fala em ausência');
SELECT is(pg_temp.assina('n1', 'dora'), 'aprovado 1/1', 'a Diretora assina sozinha');
SELECT is(pg_temp.paga('n1', 'compras'), 'Quem pediu o pagamento não pode pagar', 'quem pediu não paga');
SELECT is(pg_temp.tela('n1', 'compras', 'eu_pedi'), 'true', 'e a tela avisa antes');
SELECT is(pg_temp.tela('n1', 'otto', 'eu_pedi'), 'false', 'para outra pessoa, não');
SELECT is(pg_temp.paga('n1', 'otto'), 'pago', 'outra pessoa paga');
SELECT is(pg_temp.conta('n2', 1000, 'compras', 'otto'), 'ok ok', 'um lança e outro pede a aprovação');
SELECT is(pg_temp.assina('n2', 'ana'), 'aprovado 1/1', 'até R$ 5.000 a analista aprova');
SELECT is(pg_temp.paga('n2', 'compras') || ' | ' || pg_temp.paga('n2', 'otto'), 'Quem pediu o pagamento não pode pagar | Quem pediu o pagamento não pode pagar', 'nenhum dos dois paga');
SELECT is(pg_temp.api('servico', format('SELECT public.reservar_pix_fornecedor(%L, %L, %L, 1000, ''_t1'') ->> ''codigo''', (SELECT otto FROM _fx), (SELECT empresa FROM _fx), pg_temp.id('n2'))), 'chave_nao_cadastrada', 'PIX sem chave é recusado antes');
INSERT INTO public.fornecedor_chaves_pix (fornecedor_id, empresa_id, tipo_chave, chave_pix, titular_documento, status, cadastrada_em, cadastrada_por, video_validacao_ref, validada_por, validada_em)
SELECT c.forn, empresa, 'CNPJ', f.cnpj, f.cnpj, 'validada', now() - interval '3 days', compras, '_t', dora, now() - interval '2 days' FROM _c c JOIN public.fornecedores f ON f.id = c.forn, _fx WHERE c.nome = 'n2';
SELECT is(pg_temp.api('servico', format('SELECT public.reservar_pix_fornecedor(%L, %L, %L, 1000, ''_t2'') ->> ''codigo''', (SELECT otto FROM _fx), (SELECT empresa FROM _fx), pg_temp.id('n2'))), 'quem_pediu_nao_paga', 'quem pediu também não envia o PIX');
SELECT is(pg_temp.api('servico', format('SELECT public.reservar_pix_fornecedor(%L, %L, %L, 1000, ''_t3'') ->> ''liberado''', (SELECT dora FROM _fx), (SELECT empresa FROM _fx), pg_temp.id('n2'))), 'true', 'outra pessoa envia');

-- 2. Marcar a ausência ----------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.marca(p_quem text, p_de int, p_ate int) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT ''marcada'' FROM public.marcar_ausencia_alcada(%L, %L, ''viagem'')', (SELECT hoje + p_de FROM _fx), (SELECT hoje + p_ate FROM _fx))) $$;
SELECT is(pg_temp.marca('otto', 0, 5), 'A ausência só vale para quem tem papel na alçada', 'quem não tem papel não marca');
SELECT is(pg_temp.marca('dora', -1, 5), 'Período inválido: de hoje em diante, até 90 dias', 'não vale para trás');
SELECT is(pg_temp.marca('dora', 0, 91), 'Período inválido: de hoje em diante, até 90 dias', 'nem por mais de 90 dias');
SELECT is(pg_temp.marca('dora', 3, 5), 'marcada', 'viagem na semana que vem');
SELECT is(pg_temp.conta('f1', 8000) || ' ' || pg_temp.assina('f1', 'ana'), 'ok ok alcada_insuficiente', 'enquanto ela não sai, nada muda');
SELECT is(pg_temp.marca('dora', 4, 9), 'Já existe uma ausência marcada nesse período', 'sem dois períodos por cima');
SELECT is(pg_temp.marca('dora', 0, 1), 'marcada', 'e ausência a partir de hoje');
-- Não há policy de INSERT em ausencias_alcada: o recado é "violates row-level security policy"
-- (42501). O outro texto possível, "permission denied", é o mesmo 42501 quando falta o GRANT.
SELECT matches(pg_temp.api('ana', 'INSERT INTO public.ausencias_alcada (user_id, inicio, fim) SELECT id, now(), now() FROM public.profiles LIMIT 1 RETURNING ''gravou'''), 'permission denied|violates row-level security policy', 'ninguém marca a ausência de outra pessoa');

-- 3. Os dois assinam ---------------------------------------------------------------------------------------
SELECT is(pg_temp.podem('f1'), 'ana, beto', 'a tela diz quem assina');
SELECT is(pg_temp.assina('f1', 'ana'), 'pendente 1/2', 'a primeira assinatura não libera');
SELECT is(pg_temp.paga('f1', 'otto'), 'Pagamento a fornecedor exige aprovação na alçada', 'e sozinha não paga');
SELECT is(pg_temp.assina('f1', 'ana'), 'ja_assinou', 'a mesma pessoa não assina duas vezes');
SELECT is(pg_temp.assina('f1', 'rita'), 'alcada_insuficiente', 'com os dois livres, a reserva não entra');
SELECT is(pg_temp.assina('f1', 'otto'), 'alcada_insuficiente', 'nem quem não tem papel');
SELECT is(pg_temp.assina('f1', 'beto'), 'aprovado 2/2', 'a segunda libera');
SELECT is((SELECT string_agg((x ->> 'nome') || ' ' || (x ->> 'como') || ' ' || ((x ->> 'em') IS NOT NULL), ', ' ORDER BY x ->> 'nome') FROM jsonb_array_elements(pg_temp.tela('f1', 'otto', 'assinaturas')::jsonb) x), 'ana substituto true, beto substituto true', 'os dois nomes e as horas ficam na trilha');
SELECT is((SELECT count(*)::int FROM public.aprovacao_assinaturas a JOIN public.solicitacoes_aprovacao s ON s.id = a.solicitacao_id WHERE s.conta_pagar_id = pg_temp.id('f1') AND a.titular_ausente #>> '{0,nome}' = 'dora' AND a.titular_ausente #>> '{0,origem}' = 'marcada'), 2, 'com quem estava ausente');
SELECT is(pg_temp.paga('f1', 'compras'), 'Quem pediu o pagamento não pode pagar', 'quem pediu continua sem pagar');
SELECT is(pg_temp.paga('f1', 'otto'), 'pago', 'e o pagamento sai');

CREATE FUNCTION pg_temp.avisados(p_titulo text, p_conta text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(DISTINCT p.nome, ', ' ORDER BY p.nome), 'ninguém') FROM public.alertas a JOIN _p p ON p.id = a.user_id
   WHERE a.titulo LIKE p_titulo AND a.entidade_id IS NOT DISTINCT FROM CASE WHEN p_conta IS NOT NULL THEN pg_temp.id(p_conta) END $$;
SELECT is(pg_temp.avisados('dora fora de %'), 'ana, beto, rita', 'a ausência é avisada a todos da alçada');
SELECT is(pg_temp.avisados('Pagamento liberado por dois substitutos', 'f1'), 'dora', 'e a Diretora sabe o que a dupla liberou');
SELECT is((SELECT mensagem FROM public.alertas WHERE entidade_id = pg_temp.id('f1') AND titulo = 'Pagamento liberado por dois substitutos'), 'R$ 8.000,00, _t f1. Assinaram ana e beto.', 'com valor, para quem e quem assinou');
SELECT is(pg_temp.avisados('Pagamento espera a sua assinatura', 'f1'), 'beto', 'depois da primeira assinatura, a outra pessoa é chamada');

-- 4. Quem pediu não assina: entra a reserva ------------------------------------------------------------------
SELECT is(pg_temp.conta('r1', 9000, 'ana'), 'ok ok', 'a substituta lança e pede');
SELECT is(pg_temp.podem('r1'), 'beto, rita', 'entra a reserva no lugar dela');
SELECT is(pg_temp.assina('r1', 'ana'), 'autoaprovacao_nao_permitida', 'quem pediu não assina');
SELECT is(pg_temp.assina('r1', 'beto') || ', ' || pg_temp.assina('r1', 'rita'), 'pendente 1/2, aprovado 2/2', 'os outros dois liberam');
SELECT is(pg_temp.paga('r1', 'ana') || ' | ' || pg_temp.paga('r1', 'otto'), 'Quem pediu o pagamento não pode pagar | pago', 'e quem pediu também não paga');
SELECT is(pg_temp.conta('r2', 9000, 'compras', 'beto'), 'ok ok', 'um lança, o substituto pede');
SELECT is(pg_temp.podem('r2'), 'ana, rita', 'pedir a aprovação também impede');
SELECT is(pg_temp.conta('r3', 900, 'ana') || ' ' || pg_temp.assina('r3', 'beto') || ' ' || pg_temp.assina('r3', 'rita'), 'ok ok pendente 1/2 aprovado 2/2', 'conta pequena que a analista pediu: a dupla também resolve');
SELECT is(pg_temp.marca('beto', 0, 2), 'marcada', 'um substituto também sai');
SELECT is(pg_temp.podem('r1'), 'ninguém', 'pedida por uma e com o outro fora, sobra uma pessoa: não há dupla');
SELECT is(pg_temp.assina('r2', 'rita') || ' ' || pg_temp.assina('r2', 'beto'), 'pendente 1/2 autoaprovacao_nao_permitida', 'uma pessoa só nunca libera');
SELECT is(pg_temp.assina('r2', 'ana'), 'aprovado 2/2', 'com a segunda, libera');

SELECT is(pg_temp.avisados('Pagamento espera a sua aprovação', 'r1'), 'beto, rita', 'pedido novo, com a Diretora fora: avisa quem pode assinar');
SELECT is(pg_temp.avisados('Pagamento espera a sua aprovação', 'n1'), 'dora', 'com ela em serviço, só ela');
SELECT is(pg_temp.avisados('Pagamento espera a sua aprovação', 'n2'), 'ana', 'até o limite, só a analista');

-- 5. A volta da Diretora -----------------------------------------------------------------------------------------
SELECT is(pg_temp.conta('v1', 12000) || ' ' || pg_temp.assina('v1', 'ana'), 'ok ok pendente 1/2', 'uma assinou');
CREATE FUNCTION pg_temp.encerra(p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(NULLIF(pg_temp.api(p_quem, format('SELECT public.encerrar_ausencia_alcada(%L)::text',
    (SELECT a.id FROM public.ausencias_alcada a, _fx WHERE a.user_id = dora AND a.inicio = hoje))), ''), 'encerrada') $$;
SELECT is(pg_temp.encerra('ana'), 'Ausência não encontrada', 'só a própria pessoa encerra a ausência');
SELECT is(pg_temp.encerra('dora'), 'encerrada', 'ela volta antes');
SELECT is(pg_temp.assina('v1', 'rita'), 'alcada_insuficiente', 'de volta, a dupla para de valer');
SELECT is(pg_temp.assina('v1', 'dora'), 'aprovado 2/1', 'e ela assina sozinha');
SELECT is(pg_temp.paga('v1', 'otto') || ' ' || pg_temp.paga('r2', 'otto'), 'pago pago', 'o que a dupla já tinha liberado continua valendo');

-- 6. Férias que vêm do Departamento Pessoal ---------------------------------------------------------------------------
INSERT INTO public.acesso_usuario (colaborador_id, auth_user_id, email, ativo) SELECT '00000000-0000-4000-8000-0000000000d0', dora, 'dora@teste.invalid', true FROM _fx;
INSERT INTO public.tarefa_ferias (dp_ferias_id, colaborador_id, inicio, fim, situacao, ocorrido_em) SELECT '_t', '00000000-0000-4000-8000-0000000000d0', hoje - 3, hoje, 'marcada', now() FROM _fx;
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx WHERE a.titulo LIKE 'dora fora de %' AND a.user_id = ana), 3, 'as férias do DP também são avisadas');
SELECT is(pg_temp.conta('d1', 7000) || ' ' || pg_temp.podem('d1'), 'ok ok ana, rita', 'de férias até hoje: a dupla vale (o outro substituto segue fora)');
SELECT is(pg_temp.assina('d1', 'ana') || ' ' || pg_temp.assina('d1', 'rita'), 'pendente 1/2 aprovado 2/2', 'e assina');
UPDATE public.papeis_alcada_pagamento SET ativo = false WHERE user_id = (SELECT rita FROM _fx);
SELECT is(pg_temp.paga('d1', 'otto'), 'Pagamento a fornecedor exige aprovação na alçada', 'papel retirado antes de pagar: a assinatura dela não vale mais');
UPDATE public.papeis_alcada_pagamento SET ativo = true WHERE user_id = (SELECT rita FROM _fx);
UPDATE public.tarefa_ferias SET situacao = 'cancelada' WHERE dp_ferias_id = '_t';
SELECT is(pg_temp.tela('d1', 'otto', 'titular_ausente'), NULL, 'férias canceladas no DP: a dupla acaba');
SELECT is(pg_temp.api('compras', format('UPDATE public.contas_pagar SET valor = 7100 WHERE id = %L RETURNING ''mudou''', pg_temp.id('d1'))) || ' ' || pg_temp.paga('d1', 'otto'),
  'mudou Pagamento a fornecedor exige aprovação na alçada', 'valor mudou depois das assinaturas: não sai');
-- 7. O sócio, a espera de 4 horas e a falta de última hora -----------------------------------------------------------------
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT jo, 'socio' FROM _fx;
CREATE FUNCTION pg_temp.marca_outro(p_quem text, p_de_quem text, p_de int) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT ''marcada'' FROM public.marcar_ausencia_alcada(%L, %L, ''faltou'', %L)', (SELECT hoje + p_de FROM _fx), (SELECT hoje + p_de FROM _fx), (SELECT id FROM _p WHERE nome = p_de_quem))) $$;
CREATE FUNCTION pg_temp.cancela(p text, p_quem text, p_motivo text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(NULLIF(pg_temp.api(p_quem, format('SELECT public.cancelar_liberacao_dupla(%L, %L)::text', pg_temp.id(p), p_motivo)), ''), 'cancelada') $$;
CREATE FUNCTION pg_temp.passam_horas(p text) RETURNS void LANGUAGE sql AS $$
  UPDATE public.aprovacao_assinaturas a SET assinado_em = a.assinado_em - interval '4 hours 5 minutes' FROM public.solicitacoes_aprovacao s WHERE s.id = a.solicitacao_id AND s.conta_pagar_id = pg_temp.id(p) $$;
SELECT is(pg_temp.conta('s1', 8000) || ' ' || pg_temp.assina('s1', 'jo'), 'ok ok aprovado 1/1', 'o sócio aprova sozinho');
SELECT is(pg_temp.marca('jo', 0, 1), 'marcada', 'o sócio sai');
SELECT is(pg_temp.conta('s2', 8000) || ' ' || pg_temp.podem('s2'), 'ok ok ninguém', 'com só o sócio fora, a Diretora resolve');
SELECT is(pg_temp.assina('s2', 'ana'), 'alcada_insuficiente', 'e a dupla não assina');
SELECT is(pg_temp.conta('s3', 8000, 'dora') || ' ' || pg_temp.podem('s3'), 'ok ok ana, rita', 'no que a Diretora pediu, com o sócio fora, vale a dupla');
SELECT is(pg_temp.conta('s6', 900, 'dora') || ' ' || pg_temp.assina('s6', 'ana'), 'ok ok aprovado 1/1', 'pequeno, pedido pela Diretora: a analista aprova');
SELECT is(pg_temp.avisados('Pagamento pedido por um titular foi aprovado', 's6'), 'jo', 'e o outro titular é avisado');
SELECT is(pg_temp.marca_outro('ana', 'dora', 0), 'Um titular registra a falta de qualquer pessoa; a reserva, só a de um titular', 'substituta não registra a falta da Diretora');
SELECT is(pg_temp.marca_outro('otto', 'dora', 0), 'Um titular registra a falta de qualquer pessoa; a reserva, só a de um titular', 'nem quem não tem papel');
SELECT is(pg_temp.marca_outro('rita', 'dora', 0), 'marcada', 'a reserva registra');
SELECT is((SELECT p.nome FROM public.ausencias_alcada a JOIN _p p ON p.id = a.registrada_por, _fx WHERE a.user_id = dora AND a.inicio = hoje AND a.encerrada_em IS NULL), 'rita', 'e fica guardado quem registrou');
SELECT is(pg_temp.conta('s4', 25000) || ' ' || pg_temp.podem('s4'), 'ok ok ana, rita', 'os dois titulares fora: a dupla');
SELECT is(pg_temp.assina('s4', 'ana') || ' ' || pg_temp.assina('s4', 'rita'), 'pendente 1/2 aprovado 2/2', 'os dois assinam R$ 25.000');
SELECT is(pg_temp.paga('s4', 'otto'), 'Pagamento a fornecedor exige aprovação na alçada', 'mas ainda não sai');
SELECT ok(pg_temp.tela('s4', 'otto', 'libera_em')::timestamptz BETWEEN now() + interval '4 hours' AND clock_timestamp() + interval '4 hours', 'a tela diz quando sai: 4 horas depois da segunda assinatura');
SELECT is(pg_temp.avisados('Pagamento liberado por dois substitutos', 's4'), 'dora, jo', 'os dois titulares são avisados');
SELECT matches((SELECT mensagem FROM public.alertas WHERE titulo = 'Pagamento liberado por dois substitutos' AND entidade_id = pg_temp.id('s4') LIMIT 1), 'Sai depois de .* às .*; até lá dá para cancelar', 'com a hora e o aviso de que dá para cancelar');
SELECT pg_temp.passam_horas('s4');
SELECT is(pg_temp.paga('s4', 'otto'), 'pago', 'passadas as 4 horas, sai');
SELECT is(pg_temp.cancela('s4', 'jo', 'não era para pagar'), 'O pagamento já saiu ou está saindo', 'pago não se cancela');
SELECT is(pg_temp.conta('s5', 25000) || ' ' || pg_temp.assina('s5', 'ana') || ' ' || pg_temp.assina('s5', 'rita'), 'ok ok pendente 1/2 aprovado 2/2', 'outro de R$ 25.000');
SELECT is(pg_temp.api('jo', 'SELECT string_agg(descricao || '' '' || assinaram || '' '' || (libera_em IS NOT NULL), '', '' ORDER BY descricao) FROM public.liberados_pela_dupla()'), '_t r3 beto e rita false, _t s5 ana e rita true', 'o sócio vê o que a dupla liberou e ainda não saiu');
SELECT is(pg_temp.api('ana', 'SELECT count(*)::text FROM public.liberados_pela_dupla()'), '0', 'a substituta, não');
SELECT is(pg_temp.api('rita', 'SELECT string_agg(nome, '', '' ORDER BY nome) FROM public.pessoas_da_alcada()'), 'ana, beto, dora, jo, rita', 'quem está na alçada vê quem mais está');
SELECT is(pg_temp.api('otto', 'SELECT count(*)::text FROM public.pessoas_da_alcada()'), '0', 'quem não está, não');
SELECT is(pg_temp.cancela('s5', 'ana', 'não era para pagar'), 'Só a Diretora Financeira ou um sócio cancela a liberação', 'substituta não cancela');
SELECT is(pg_temp.cancela('s5', 'jo', ' '), 'Diga o motivo do cancelamento', 'pede o motivo');
SELECT is(pg_temp.cancela('s5', 'jo', 'não era para pagar'), 'cancelada', 'o sócio cancela, mesmo de fora');
SELECT pg_temp.passam_horas('s5');
SELECT is(pg_temp.paga('s5', 'otto'), 'Pagamento a fornecedor exige aprovação na alçada', 'e nem depois das 4 horas ele sai');
SELECT is(pg_temp.pede('s5', 'compras') || ' ' || pg_temp.assina('s5', 'jo') || ' ' || pg_temp.paga('s5', 'otto'), 'ok aprovado 1/1 pago', 'com pedido novo e a assinatura do sócio, sai na hora');
SELECT is(pg_temp.api('ana', 'UPDATE public.parametros_pagamento SET valor = 0 RETURNING ''mudou'''), 'permission denied for table parametros_pagamento', 'ninguém muda a espera pela API');

-- 8. Contornos ---------------------------------------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.ultimo(p text) RETURNS uuid LANGUAGE sql AS $$
  SELECT s.id FROM public.solicitacoes_aprovacao s WHERE s.conta_pagar_id = pg_temp.id(p) ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC LIMIT 1 $$;
SELECT is(pg_temp.conta('x1', 25000) || ' ' || pg_temp.api('ana', format('INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id, assinado_em) SELECT %L, id, ''2020-01-01'' FROM (SELECT %L::uuid AS id) x RETURNING assinado_em >= now()', pg_temp.ultimo('x1'), (SELECT ana FROM _fx))), 'ok ok true', 'a hora da assinatura é a do banco, e não a que a pessoa mandar');
SELECT is(pg_temp.api('otto', format('UPDATE public.solicitacoes_aprovacao SET status = ''aprovado'' WHERE id = %L RETURNING status', pg_temp.ultimo('x1'))), 'O pagamento é aprovado pela tela de aprovações', 'ninguém grava "aprovado" direto');
SELECT is(pg_temp.api('servico', format('UPDATE public.solicitacoes_aprovacao SET status = ''aprovado'' WHERE id = %L RETURNING status', pg_temp.ultimo('x1'))), 'O pagamento é aprovado pela tela de aprovações', 'nem o servidor');
SELECT is(pg_temp.assina('x1', 'rita'), 'aprovado 2/2', 'pela função, aprova');
SELECT is(pg_temp.api('otto', format('UPDATE public.solicitacoes_aprovacao SET status = ''pendente'' WHERE id = %L RETURNING status', pg_temp.ultimo('x1'))), 'O pagamento é aprovado pela tela de aprovações', 'e o que foi decidido não reabre');
SELECT is(pg_temp.conta('x2', 8000), 'ok ok', 'conta para ver quem está livre');
SELECT is(pg_temp.podem('x2'), 'ana, rita', 'com beto fora, ana e rita');
UPDATE public.ausencias_alcada SET encerrada_em = now() WHERE user_id = (SELECT beto FROM _fx);
SELECT is(pg_temp.podem('x2'), 'ana, beto', 'beto voltou');
UPDATE public.user_empresas SET ativo = false WHERE user_id = (SELECT beto FROM _fx);
SELECT is(pg_temp.podem('x2'), 'ana, rita', 'sem vínculo com a empresa ele não conta: entra a reserva');
UPDATE public.user_empresas SET ativo = true WHERE user_id = (SELECT beto FROM _fx);
UPDATE public.user_roles SET is_active = false WHERE user_id = (SELECT beto FROM _fx);
SELECT is(pg_temp.podem('x2'), 'ana, rita', 'desligado do Financeiro, também não');
UPDATE public.user_roles SET is_active = true WHERE user_id = (SELECT beto FROM _fx);
INSERT INTO public.contas_bancarias (id, empresa_id, banco, agencia, conta, saldo_atual) SELECT empresa, empresa, '_t', '1', '1', 0 FROM _fx;
SELECT is(pg_temp.conta('x3', 1000) || ' ' || pg_temp.assina('x3', 'ana'), 'ok ok aprovado 1/1', 'conta aprovada');
INSERT INTO public.movimentacoes (empresa_id, conta_bancaria_id, conta_pagar_id, tipo, valor, data_movimentacao, descricao, origem) SELECT empresa, empresa, pg_temp.id('x3'), 'saida', 0.01, hoje, '_t', 'conciliacao' FROM _fx;
SELECT is(pg_temp.paga('x3', 'compras'), 'Quem pediu o pagamento não pode pagar', 'um centavo conciliado não libera o resto para quem pediu');

-- 9. Mais contornos ----------------------------------------------------------------------------------------------------------
UPDATE public.ausencias_alcada SET encerrada_em = now() WHERE encerrada_em IS NULL;
SELECT is(pg_temp.conta('y1', 1000) || ' ' || pg_temp.assina('y1', 'ana'), 'ok ok aprovado 1/1', 'aprovada');
SELECT is(pg_temp.api('compras', format('UPDATE public.contas_pagar SET status = ''pago'' WHERE id = %L RETURNING status', pg_temp.id('y1'))), 'Quem pediu o pagamento não pode pagar', 'pago sem dizer o valor também é pagar');
SELECT is(pg_temp.api('compras', format('UPDATE public.contas_pagar SET status = ''parcial'' WHERE id = %L RETURNING status', pg_temp.id('y1'))), 'Quem pediu o pagamento não pode pagar', 'e parcial sem valor');
SELECT is(pg_temp.marca('dora', 0, 0), 'marcada', 'a Diretora sai; o sócio fica');
SELECT is(pg_temp.conta('y2', 8000, 'ana') || ' ' || pg_temp.podem('y2'), 'ok ok ninguém', 'pedido pela analista, com o sócio em serviço: não há dupla');
SELECT is(pg_temp.assina('y2', 'rita') || ' ' || pg_temp.assina('y2', 'jo'), 'alcada_insuficiente aprovado 1/1', 'a reserva não assina; o sócio decide');
SELECT is(pg_temp.conta('y3', 8000) || ' ' || pg_temp.podem('y3'), 'ok ok ana, beto', 'pedido por outra pessoa: o sócio ou os dois substitutos');
SELECT is(pg_temp.marca_outro('rita', 'beto', 0), 'Um titular registra a falta de qualquer pessoa; a reserva, só a de um titular', 'a reserva não tira um substituto do caminho');
SELECT is(pg_temp.marca_outro('rita', 'jo', 0), 'marcada', 'a falta do sócio ela registra');
SELECT is(pg_temp.avisados('Marcaram você como fora'), 'dora, jo', 'e quem foi marcado é avisado na hora');
SELECT is((SELECT acao_url FROM public.alertas a, _fx WHERE a.user_id = jo AND a.titulo = 'Marcaram você como fora' LIMIT 1), '/aprovacoes', 'com o caminho para desmentir');
SELECT is(COALESCE(NULLIF(pg_temp.api('jo', format('SELECT public.encerrar_ausencia_alcada(%L)::text', (SELECT a.id FROM public.ausencias_alcada a, _fx WHERE a.user_id = jo AND a.encerrada_em IS NULL))), ''), 'desmentida'), 'desmentida', 'e desmente');
SELECT is(pg_temp.conta('y4', 9000, 'jo'), 'ok ok', 'o sócio pede');
SELECT is(pg_temp.api('jo', format('UPDATE public.solicitacoes_aprovacao SET status = ''cancelado'' WHERE id = %L RETURNING status', pg_temp.ultimo('y4'))) || ' ' || pg_temp.pede('y4', 'otto'), 'cancelado ok', 'cancela, e outra pessoa pede de novo');
SELECT is(pg_temp.assina('y4', 'jo'), 'autoaprovacao_nao_permitida', 'ele continua sem poder aprovar');
UPDATE public.user_roles SET expires_at = now() - interval '1 day' WHERE user_id = (SELECT beto FROM _fx);
SELECT is(pg_temp.podem('y3'), 'ninguém', 'acesso vencido não conta como livre');
UPDATE public.user_roles SET expires_at = NULL WHERE user_id = (SELECT beto FROM _fx);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT otto, 'diretora_financeira' FROM _fx;
SELECT is(pg_temp.podem('y3'), 'ninguém', 'duas Diretoras e só uma fora: a outra aprova');
UPDATE public.papeis_alcada_pagamento SET ativo = false WHERE user_id = (SELECT otto FROM _fx);
SELECT matches(pg_get_functiondef('public.reservar_pix_fornecedor(uuid,uuid,uuid,numeric,text,text,text,boolean)'::regprocedure), 'FOR UPDATE;', 'o PIX trava a conta antes de ler a aprovação');

SELECT is((SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'private'
            AND p.proname IN ('ausencia_de', 'titulares_fora', 'quem_aprova', 'dupla_libera_em', 'parametro_pagamento', 'pediu_a_conta', 'pediu_e_quer_pagar', 'quem_pede_nao_paga', 'substitutos_da_conta', 'livre_para_assinar')
            AND has_function_privilege('authenticated', p.oid, 'EXECUTE')), 0, 'as regras não são chamadas de fora');

SELECT * FROM finish();
ROLLBACK;
