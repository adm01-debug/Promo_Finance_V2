-- ============================================================
-- pgTAP: avisos que chegam e não se repetem (migration 20261229170000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/avisos_que_chegam.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(51);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS adm, gen_random_uuid() AS fin, gen_random_uuid() AS a, gen_random_uuid() AS b, gen_random_uuid() AS ca, gen_random_uuid() AS cb;
DELETE FROM public.alertas; DELETE FROM public.performance_alerts; DELETE FROM public.integrity_alerts; DELETE FROM public.sefaz_dfe_cursor;
DELETE FROM public.contas_pagar; DELETE FROM public.contas_receber;
INSERT INTO auth.users (id, email) SELECT u, u || '@teste.invalid' FROM _fx, LATERAL (VALUES (adm), (fin)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT a, adm, '_t A', '11444777000161' FROM _fx UNION ALL SELECT b, adm, '_t B', '11222333000181' FROM _fx;
DELETE FROM public.user_empresas WHERE user_id IN (SELECT adm FROM _fx UNION SELECT fin FROM _fx);
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo, is_default) SELECT adm, a, 'admin'::public.app_role, true, true FROM _fx UNION ALL SELECT adm, b, 'admin', true, false FROM _fx UNION ALL SELECT fin, a, 'financeiro', true, true FROM _fx;
DELETE FROM public.user_roles WHERE user_id IN (SELECT adm FROM _fx UNION SELECT fin FROM _fx);
INSERT INTO public.user_roles (user_id, role, is_active) SELECT adm, 'admin'::public.app_role, true FROM _fx UNION ALL SELECT fin, 'financeiro', true FROM _fx;
CREATE FUNCTION pg_temp.api(p_quem text, p_sql text, p_papel text DEFAULT 'authenticated') RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_uid text := COALESCE((SELECT to_jsonb(f) ->> p_quem FROM _fx f), ''); v text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', p_papel, true),
          set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('sub', nullif(v_uid, ''), 'role', p_papel))::text, true);
  EXECUTE format('SET LOCAL ROLE %I', p_papel);
  EXECUTE p_sql INTO v;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v;
EXCEPTION WHEN OTHERS THEN
  RETURN 'ERRO ' || SQLERRM;
END $$;

-- 1. Vencimento ---------------------------------------------------------------------------------
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, user_id, empresa_id, status)
SELECT ca, '_t conta da A', 10, CURRENT_DATE + 2, adm, a, 'pendente' FROM _fx UNION ALL SELECT cb, '_t conta da B', 20, CURRENT_DATE - 1, adm, b, 'pendente' FROM _fx;
SELECT is(public.gerar_alertas_vencimento(), 3, 'um aviso por pessoa e conta');
SELECT is((SELECT count(*)::int FROM public.alertas, _fx WHERE entidade_id = cb AND empresa_id = b), 1, 'a conta da B avisa como B, mesmo com a A como padrão da pessoa');
SELECT is((SELECT count(*)::int FROM public.alertas, _fx WHERE entidade_id = ca AND empresa_id = a), 2, 'e a da A, como A');
SELECT is(public.gerar_alertas_vencimento(), 0, 'no mesmo dia não repete');
UPDATE public.alertas SET created_at = created_at - interval '2 days';
SELECT is(public.gerar_alertas_vencimento(), 0, 'dias depois, sem ler, também não');
UPDATE public.contas_pagar SET data_vencimento = CURRENT_DATE - 1 WHERE id = (SELECT ca FROM _fx);
SELECT is(public.gerar_alertas_vencimento(), 2, 'venceu: avisa de novo, mais grave');
SELECT is((SELECT count(*)::int FROM public.alertas, _fx WHERE entidade_id = ca AND prioridade = 'critica'), 2, 'como crítico');
UPDATE public.alertas SET created_at = created_at - interval '2 days';
UPDATE public.alertas SET lido = true WHERE entidade_id = (SELECT cb FROM _fx);
SELECT is(public.gerar_alertas_vencimento(), 1, 'quem leu e não resolveu é lembrado');
SET LOCAL session_replication_role = replica;
UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = (SELECT ca FROM _fx);
SET LOCAL session_replication_role = origin;
SELECT public.gerar_alertas_vencimento();
SELECT is((SELECT count(*)::int FROM public.alertas, _fx WHERE entidade_id = ca AND lido IS NOT TRUE), 0, 'conta resolvida sai da lista de não lidos');
SELECT ok((SELECT count(*) >= 4 FROM public.alertas, _fx WHERE entidade_id = ca), 'sem apagar nenhum aviso');
INSERT INTO public.alertas (user_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo) SELECT adm, '_t', '_t', '_t', 'alta', cb, 'conta_pagar' FROM _fx;
SELECT is((SELECT empresa_id FROM public.alertas WHERE tipo = '_t'), (SELECT b FROM _fx), 'qualquer aviso de conta leva a empresa da conta');
INSERT INTO public.alertas (user_id, tipo, titulo, mensagem, prioridade) SELECT adm, '_t2', '_t', '_t', 'alta' FROM _fx;
SELECT is((SELECT empresa_id FROM public.alertas WHERE tipo = '_t2'), (SELECT a FROM _fx), 'sem conta, segue a empresa padrão da pessoa');

-- 2. Um aviso por problema -----------------------------------------------------------------------------
INSERT INTO public.sefaz_dfe_cursor (cnpj, ambiente, ultima_consulta) VALUES ('11444777000161', 'producao', now() - interval '1 day');
SELECT is(public.sefaz_detect_stuck_cursors(), 1, 'consulta à Receita parada: um aviso');
UPDATE public.integrity_alerts SET alert_hour = alert_hour - interval '3 hours', created_at = created_at - interval '3 hours';
SELECT is(public.sefaz_detect_stuck_cursors(), 0, 'horas depois, o mesmo problema não abre outro');
SELECT is((SELECT count(*)::int FROM public.integrity_alerts WHERE resolved_at IS NULL AND metadata ? 'visto_em'), 1, 'e o aviso diz quando foi visto');
UPDATE public.sefaz_dfe_cursor SET ultima_consulta = now();
SELECT public.sefaz_detect_stuck_cursors();
SELECT is((SELECT resolved_reason FROM public.integrity_alerts), 'A consulta à Receita voltou ao normal', 'voltou: fecha sozinho');
UPDATE public.sefaz_dfe_cursor SET ultima_consulta = now() - interval '1 day';
SELECT is(public.sefaz_detect_stuck_cursors(), 1, 'parou de novo: aviso novo');

CREATE FUNCTION pg_temp.lento(p_grav text, p_hora int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.performance_alerts (source, alert_key, alert_hour, severity, reason, current_value, sample_count) VALUES ('pg_stat_statements', '_t', date_trunc('hour', now()) + make_interval(hours => p_hora), p_grav, 'r' || p_hora, p_hora, 1)
  ON CONFLICT (source, alert_key, alert_hour) DO UPDATE SET reason = excluded.reason $$;
SELECT pg_temp.lento('warning', 0), pg_temp.lento('warning', 1), pg_temp.lento('info', 2);
SELECT is((SELECT count(*) || ' ' || max(reason) || ' ' || max(metadata ->> 'vezes') FROM public.performance_alerts), '1 r2 3', 'consulta lenta que continua lenta: um aviso, atualizado');
SELECT pg_temp.lento('critical', 3);
SELECT is((SELECT count(*)::int FROM public.performance_alerts), 2, 'ficou mais grave: aviso novo');
UPDATE public.performance_alerts SET created_at = created_at - interval '8 days';
SELECT pg_temp.lento('critical', 4);
SELECT is((SELECT count(*)::int FROM public.performance_alerts WHERE resolved_at IS NULL), 1, 'dias depois sem sinal, volta como aviso novo; o antigo se encerra');
UPDATE public.performance_alerts SET resolved_at = now();
SELECT pg_temp.lento('warning', 5);
SELECT is((SELECT count(*)::int FROM public.performance_alerts), 4, 'resolvido e voltou: aviso novo');

-- Quatro jeitos de o aviso se calar com o problema em curso
CREATE TEMP TABLE _envios (id uuid);
CREATE OR REPLACE FUNCTION net.http_post(url text, body jsonb DEFAULT '{}'::jsonb, params jsonb DEFAULT '{}'::jsonb, headers jsonb DEFAULT '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds integer DEFAULT 5000)
 RETURNS bigint LANGUAGE plpgsql AS $$ BEGIN INSERT INTO pg_temp._envios VALUES ((body #>> '{alert,id}')::uuid); RETURN 1; END $$;
INSERT INTO public.integration_secrets (chave, valor) SELECT 'internal_jobs', '_t' WHERE NOT EXISTS (SELECT 1 FROM public.integration_secrets WHERE chave = 'internal_jobs');
CREATE FUNCTION pg_temp.aviso(p_chave text, p_horas int, p_saiu boolean, p_visto int DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  INSERT INTO public.performance_alerts (source, alert_key, alert_hour, severity, reason, current_value, created_at)
  VALUES ('cron', p_chave, date_trunc('hour', now()) - make_interval(hours => p_horas), 'critical', 'antigo', 1, now() - make_interval(hours => p_horas));
  UPDATE public.performance_alerts SET notified_at = CASE WHEN p_saiu THEN created_at END, notified_channels = jsonb_build_object('email', jsonb_build_object('ok', p_saiu)),
         metadata = jsonb_build_object('visto_em', now() - make_interval(hours => COALESCE(p_visto, 1))) WHERE alert_key = p_chave;
  DELETE FROM _envios; END $$;
CREATE FUNCTION pg_temp.repete(p_chave text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN
  INSERT INTO public.performance_alerts (source, alert_key, severity, reason, current_value) VALUES ('cron', p_chave, 'critical', 'agora', 2) ON CONFLICT (source, alert_key, alert_hour) DO NOTHING;
  RETURN (SELECT count(*) FROM _envios) || ' envio(s), ' || (SELECT count(*) FROM public.performance_alerts WHERE alert_key = p_chave AND resolved_at IS NULL) || ' aberto(s)'; END $$;
SELECT pg_temp.aviso('_nao_saiu', 73, false);
SELECT is(pg_temp.repete('_nao_saiu'), '1 envio(s), 1 aberto(s)', 'crítico que não conseguiu sair: o mesmo aviso tenta de novo');
SELECT is(pg_temp.repete('_nao_saiu'), '1 envio(s), 1 aberto(s)', 'na mesma hora, uma tentativa só');
UPDATE public.performance_alerts SET metadata = metadata || jsonb_build_object('tentou_em', now() - interval '1 hour') WHERE alert_key = '_nao_saiu';
DELETE FROM _envios;
SELECT is(pg_temp.repete('_nao_saiu'), '1 envio(s), 1 aberto(s)', 'uma hora depois, outra');
UPDATE public.performance_alerts SET notified_at = now(), metadata = metadata || jsonb_build_object('tentou_em', now() - interval '1 hour') WHERE alert_key = '_nao_saiu';
DELETE FROM _envios;
SELECT is(pg_temp.repete('_nao_saiu'), '0 envio(s), 1 aberto(s)', 'depois que saiu, não repete');
SELECT pg_temp.aviso('_sumiu', 120, true, 72);
SELECT is(pg_temp.repete('_sumiu'), '1 envio(s), 1 aberto(s)', 'sumiu por três dias e voltou: aviso novo, e o antigo se encerra');
SELECT pg_temp.aviso('_semana', 169, true);
SELECT is(pg_temp.repete('_semana'), '1 envio(s), 1 aberto(s)', 'sete dias depois de sair, lembra de novo');
SELECT pg_temp.aviso('_tres_dias', 73, true), pg_temp.repete('_tres_dias');
SELECT is(pg_temp.api('adm', 'SELECT count(*)::text FROM public.get_performance_alerts(p_days => 1, p_incluir_resolvidos => false) WHERE alert_key = ''_tres_dias'''), '1', 'o painel de um dia mostra o problema de três dias que continua');
SELECT is((SELECT count(*)::int FROM pg_proc WHERE proname = 'get_performance_alerts' AND prosrc LIKE '%visto_em%'), 2, 'nas duas versões da função');

INSERT INTO cron.job (jobid, schedule, command, nodename, nodeport, database, username, active, jobname) VALUES (999901, '0 * * * *', 'select 1', 'localhost', 5432, 'postgres', 'postgres', true, '_t_rotina');
INSERT INTO cron.job_run_details (jobid, runid, status, start_time, end_time, return_message) SELECT 999901, 990000000 - h, CASE WHEN h IN (100, 99) THEN 'failed' ELSE 'succeeded' END, now() - make_interval(hours => h, mins => 5), now() - make_interval(hours => h, mins => 4), 'm' FROM generate_series(1, 110) h;
SELECT pg_temp.aviso('job_failed:_t_rotina', 100, true, 98);
SELECT public.watch_cron_failures(90, 36);
SELECT matches((SELECT resolved_reason FROM public.performance_alerts WHERE alert_key = 'job_failed:_t_rotina'), 'executou com sucesso', 'falhou duas vezes e voltou ao normal: o aviso fecha');
DELETE FROM _envios;
INSERT INTO cron.job_run_details (jobid, runid, status, start_time, end_time, return_message) VALUES (999901, 990000001, 'failed', now() - interval '5 min', now() - interval '4 min', 'nova');
SELECT public.watch_cron_failures(90, 36);
SELECT is((SELECT count(*)::int FROM _envios e JOIN public.performance_alerts p USING (id) WHERE p.alert_key = 'job_failed:_t_rotina' AND p.resolved_at IS NULL), 1, 'falhou de novo dias depois: aviso novo, enviado');

DELETE FROM public.alertas;
SET LOCAL session_replication_role = replica;
UPDATE public.contas_pagar SET data_vencimento = CURRENT_DATE - 1, status = 'pendente' WHERE id = (SELECT cb FROM _fx);
SET LOCAL session_replication_role = origin;
SELECT public.gerar_alertas_vencimento();
UPDATE public.alertas SET created_at = created_at - interval '30 days';
SET LOCAL session_replication_role = replica;
UPDATE public.contas_pagar SET data_vencimento = CURRENT_DATE + 2 WHERE id = (SELECT cb FROM _fx);
SET LOCAL session_replication_role = origin;
SELECT ok(public.gerar_alertas_vencimento() > 0, 'vencimento adiado, aviso antigo não lido: avisa na data nova');
SELECT is((SELECT count(*)::int FROM public.alertas WHERE lido IS NOT TRUE AND mensagem NOT LIKE '%' || to_char(CURRENT_DATE + 2, 'DD/MM/YYYY')), 0, 'e o aviso da data antiga deixa de ficar pendente');
UPDATE public.alertas SET created_at = created_at - interval '3 days';
SELECT is(public.gerar_alertas_vencimento(), 0, 'sem outra mudança, não repete');
DELETE FROM public.performance_alerts;

-- 3. Rotinas e avisos para fora -------------------------------------------------------------------------
SELECT ok(pg_temp.api('nenhum', 'SELECT jsonb_typeof(public.get_cron_run_history(NULL, 5))', 'service_role') = 'array', 'o servidor lê o histórico das rotinas');
SELECT ok(pg_temp.api('fin', 'SELECT public.get_cron_run_history(NULL, 5)::text') LIKE 'ERRO Acesso negado%', 'quem não é administrador, não');
SELECT ok(pg_temp.api('nenhum', 'SELECT public.rotinas_do_dia() ? ''falha''', 'service_role') = 'true', 'e conta o dia inteiro');
SELECT ok(NOT has_function_privilege('authenticated', 'public.rotinas_do_dia()', 'EXECUTE'), 'a contagem é só do servidor');

DELETE FROM public.performance_alerts;
SELECT is(pg_temp.api('adm', 'SELECT public.avisos_externos_situacao() ->> ''saindo'''), 'true', 'sem tentativa, nada a dizer');
INSERT INTO public.performance_alerts (source, alert_key, alert_hour, severity, reason, current_value, created_at, notified_at, notified_channels) VALUES
  ('cron', 'a', now() - interval '3 days', 'warning', '_t', 1, now() - interval '3 days', now() - interval '3 days', '{"email": {"ok": true, "status": 200}}'),
  ('cron', 'b', now() - interval '2 days', 'warning', '_t', 1, now() - interval '2 days', NULL, '{"email": {"ok": false, "status": 401}}'),
  ('cron', 'c', now() - interval '1 day', 'warning', '_t', 1, now() - interval '1 day', NULL, '{"email": {"ok": false, "status": 401}}');
SELECT is(pg_temp.api('adm', 'SELECT (s ->> ''saindo'') || '' '' || (s ->> ''tentativas'') || '' '' || ((s ->> ''sem_sair_desde'')::date = (now() - interval ''2 days'')::date) FROM public.avisos_externos_situacao() s'), 'false 2 true', 'dois avisos recusados desde o último que saiu');
SELECT is(pg_temp.api('fin', 'SELECT public.avisos_externos_situacao()::text'), 'ERRO Apenas administradores', 'só o administrador vê');
SELECT ok(pg_temp.api('adm', 'SELECT public.testar_aviso_externo()::text') NOT LIKE 'ERRO%', 'o administrador testa');
SELECT is(pg_temp.api('adm', 'SELECT public.testar_aviso_externo()::text'), 'ERRO Espere um minuto para testar de novo', 'um teste por minuto');
SELECT is(pg_temp.api('fin', 'SELECT public.testar_aviso_externo()::text'), 'ERRO Apenas administradores', 'os outros, não');
UPDATE public.performance_alerts SET notified_at = now(), notified_channels = '{"email": {"ok": true, "status": 200}}' WHERE alert_key LIKE 'teste:%';
SELECT is(pg_temp.api('adm', 'SELECT public.avisos_externos_situacao() ->> ''saindo'''), 'true', 'o teste que sai encerra o aviso da tela');

SELECT has_column('public', 'relatorios_tributarios_agendados', 'motivo_inativo', 'agendamento desligado guarda o motivo');
SELECT is((SELECT count(*)::int FROM public.relatorios_tributarios_agendados WHERE empresa_id = '610db558-22b8-45e9-821f-f203cca01c3a' AND ativo), 0, 'nenhum agendamento da empresa de teste ligado');

-- Leitura "estou vivo", para o vigia de fora
DELETE FROM public.cron_job_logs WHERE job_name = 'monitor-health';
SELECT is(pg_temp.api('nenhum', 'SELECT (SELECT string_agg(r ->> ''nome'' || '' '' || (r ->> ''limite_minutos''), '', '' ORDER BY r ->> ''nome'') FROM jsonb_array_elements(p -> ''rotinas'') r) FROM public.pulso() p', 'anon'), 'agendador 10, vigia_interno 90', 'o visitante lê as duas rotinas essenciais');
SELECT is(pg_temp.api('nenhum', 'SELECT p #>> ''{rotinas,1,ultima_boa}'' FROM public.pulso() p', 'anon'), NULL, 'antes da primeira ronda, sem hora');
INSERT INTO public.cron_job_logs (job_name, executed_at, success) VALUES ('monitor-health', '2026-12-27 10:00+00', true), ('monitor-health', '2026-12-27 10:30+00', false);
SELECT is(pg_temp.api('nenhum', 'SELECT ((p #>> ''{rotinas,1,ultima_boa}'')::timestamptz = ''2026-12-27 10:00+00'') || '' '' || ((p #>> ''{rotinas,1,ultima_tentativa}'')::timestamptz = ''2026-12-27 10:30+00'') FROM public.pulso() p', 'anon'), 'true true', 'a ronda que falhou não conta como boa');
SELECT is((SELECT string_agg(DISTINCT k, ', ' ORDER BY k) FROM public.pulso() p, jsonb_array_elements(p -> 'rotinas') r, jsonb_object_keys(r) k), 'limite_minutos, nome, pausada, ultima_boa, ultima_tentativa', 'só nome, limite e horas');

SELECT * FROM finish();
ROLLBACK;
