-- ============================================================
-- pgTAP: baixa de título e acordo pelo papel de quem pede
-- (migration 20261229190210_baixa_e_acordo_conferem_papel.sql)
--
-- Cada passo roda como a API roda: papel `authenticated`, com RLS e permissões valendo.
--   psql "$DATABASE_URL" -f supabase/tests/sql/baixa_confere_papel.test.sql
-- Postgres descartável, dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(31);

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS admin, gen_random_uuid() AS financeiro, gen_random_uuid() AS visualizador, gen_random_uuid() AS operacional,
       gen_random_uuid() AS sem_papel, gen_random_uuid() AS inativo, gen_random_uuid() AS outra_empresa, gen_random_uuid() AS analista, gen_random_uuid() AS empresa,
       (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP VIEW _p AS SELECT nome, id FROM _fx, LATERAL (VALUES ('admin', admin), ('financeiro', financeiro), ('visualizador', visualizador),
  ('operacional', operacional), ('sem_papel', sem_papel), ('inativo', inativo), ('outra_empresa', outra_empresa), ('analista', analista)) v(nome, id);
INSERT INTO auth.users (id, email) SELECT id, id::text || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, admin, '_t baixa', '11444777000161' FROM _fx;
-- Ordem importa: o gatilho trg_auto_vincular_empresa_padrao (em user_roles) liga cada
-- usuário novo à PRIMEIRA empresa por created_at. Gravar user_roles DEPOIS de user_empresas
-- devolvia esse vínculo indevido ao `outra_empresa`, que precisa ficar fora desta empresa.
DELETE FROM public.user_roles r USING _p WHERE r.user_id = _p.id;
INSERT INTO public.user_roles (user_id, role, is_active)
SELECT id, (CASE WHEN nome IN ('inativo', 'outra_empresa', 'analista') THEN 'financeiro' ELSE nome END)::public.app_role, nome <> 'inativo'
  FROM _p WHERE nome <> 'sem_papel';
DELETE FROM public.user_empresas u USING _p WHERE u.user_id = _p.id;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT id, empresa, 'financeiro', true FROM _p, _fx WHERE nome <> 'outra_empresa';

INSERT INTO public.papeis_alcada_pagamento (user_id, papel) SELECT analista, 'analista_financeiro' FROM _fx;
INSERT INTO storage.buckets (id, name) VALUES ('financeiro', 'financeiro') ON CONFLICT DO NOTHING;

CREATE FUNCTION pg_temp.api(p_quem text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_uid text := (SELECT id::text FROM _p WHERE nome = p_quem);
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_uid, true), set_config('request.jwt.claim.role', 'authenticated', true),
          set_config('request.jwt.claims', jsonb_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.receber(p_quem text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); v_r text;
BEGIN
  INSERT INTO public.contas_receber (id, descricao, valor, data_vencimento, empresa_id) SELECT v, '_t ' || p_quem, 300, hoje, empresa FROM _fx;
  v_r := pg_temp.api(p_quem, format('SELECT public.registrar_recebimento_titulo(%L, 300, NULL, NULL, ''_t'', NULL, NULL)', v));
  RETURN v_r || ' / ' || (SELECT status::text || ' ' || (SELECT count(*) FROM public.movimentacoes m WHERE m.conta_receber_id = v) FROM public.contas_receber WHERE id = v);
END $$;
CREATE TEMP TABLE _conta AS SELECT gen_random_uuid() AS id;
CREATE FUNCTION pg_temp.pagar(p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.registrar_pagamento_titulo(%L, 100, NULL, NULL, ''_t'', NULL)', (SELECT id FROM _conta))) $$;
CREATE FUNCTION pg_temp.acordo(p_quem text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.api(p_quem, format('SELECT public.criar_acordo_parcelamento(%L::jsonb)', jsonb_build_object(
    'empresa_id', empresa, 'cliente_nome', '_t ' || p_quem, 'valor_original', 300, 'valor_total_acordo', 300, 'numero_parcelas', 1, 'valor_parcela', 300,
    'data_primeiro_vencimento', hoje, 'dia_vencimento', 10,
    'parcelas', jsonb_build_array(jsonb_build_object('numero_parcela', 1, 'valor', 300, 'data_vencimento', hoje))))) FROM _fx $$;
GRANT SELECT ON _fx, _p, _conta TO PUBLIC;
CREATE TEMP TABLE _forn AS SELECT gen_random_uuid() AS id;
GRANT SELECT ON _forn TO PUBLIC;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) SELECT f.id, '_t fornecedor', '10000001000199', empresa FROM _forn f, _fx;
SELECT is(pg_temp.api('admin', format('INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, empresa_id, fornecedor_id, user_id, numero_documento, status) VALUES (%L, ''_t pagar'', 100, %L, %L, %L, %L, ''p1'', ''pendente'')', c.id, hoje, empresa, f.id, admin)), 'ok', 'conta a pagar lançada pelo administrador') FROM _conta c, _fx, _forn f;

-- Recebimento
SELECT is(pg_temp.receber('admin'), 'ok / pago 1', 'administrador registra recebimento');
SELECT is(pg_temp.receber('financeiro'), 'ok / pago 1', 'financeiro registra recebimento');
SELECT is(pg_temp.receber(q), '42501 Só o financeiro ou o administrador registra recebimento / pendente 0', q || ': recebimento recusado e nada gravado')
  FROM unnest(ARRAY['visualizador', 'operacional', 'sem_papel', 'inativo']) q;
SELECT is(pg_temp.receber('outra_empresa'), '42501 forbidden_empresa_access / pendente 0', 'papel certo sem vínculo com a empresa continua recusado');

-- Acordo
SELECT is(pg_temp.acordo('admin'), 'ok', 'administrador cria acordo');
SELECT is(pg_temp.acordo('financeiro'), 'ok', 'financeiro cria acordo');
SELECT is(pg_temp.acordo(q), '42501 Só o financeiro ou o administrador cria acordo', q || ': acordo recusado')
  FROM unnest(ARRAY['visualizador', 'operacional', 'sem_papel', 'inativo']) q;
SELECT is(pg_temp.acordo('outra_empresa'), '42501 empresa_inacessivel', 'acordo: papel certo sem vínculo com a empresa continua recusado');
SELECT is((SELECT count(*)::int FROM public.acordos_parcelamento a, _fx WHERE a.empresa_id = empresa), 2, 'só os dois acordos permitidos ficaram gravados');

-- Pagamento: sem comprovante, quem tem papel para na regra do comprovante.
SELECT is(pg_temp.pagar(q), '42501 Só o financeiro ou o administrador registra pagamento', q || ': pagamento recusado')
  FROM unnest(ARRAY['visualizador', 'operacional']) q;
SELECT matches(pg_temp.pagar('financeiro'), 'comprovante', 'financeiro passa da conferência de papel e para no comprovante');
-- Pior caso: conta já aprovada e com o comprovante anexado pelo administrador. O papel continua valendo.
SELECT is(pg_temp.api('admin', format('INSERT INTO public.solicitacoes_aprovacao (user_id, conta_pagar_id, solicitado_por) VALUES (%L, %L, %L)', admin, c.id, admin)), 'ok', 'aprovação pedida') FROM _conta c, _fx;
SELECT is(pg_temp.api('analista', format('SELECT public.aprovar_solicitacao_pagamento(%L)', (SELECT s.id FROM public.solicitacoes_aprovacao s, _conta c WHERE s.conta_pagar_id = c.id))), 'ok', 'aprovada pelo analista');
INSERT INTO storage.objects (bucket_id, name) SELECT 'financeiro', 'contas_pagar/' || id || '/c.pdf' FROM _conta;
INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, user_id, storage_path, finalidade, nome_arquivo, url, created_at)
SELECT 'contas_pagar', id, empresa, admin, 'contas_pagar/' || id || '/c.pdf', 'comprovante_pagamento', 'c.pdf', 'c', clock_timestamp() FROM _conta, _fx;
SELECT is(pg_temp.pagar(q), '42501 Só o financeiro ou o administrador registra pagamento', q || ': recusado mesmo com o comprovante de outra pessoa')
  FROM unnest(ARRAY['visualizador', 'operacional', 'sem_papel', 'inativo']) q;
SELECT is(pg_temp.pagar('outra_empresa'), '42501 forbidden_empresa_access', 'pagamento: papel certo sem vínculo com a empresa continua recusado');
SELECT is((SELECT count(*)::int FROM public.movimentacoes m, _conta c WHERE m.conta_pagar_id = c.id), 0, 'nenhum pagamento recusado deixou lançamento');
SELECT is(pg_temp.pagar('financeiro'), 'ok', 'financeiro paga com o comprovante anexado');
SELECT is((SELECT status::text || ' ' || valor_pago FROM public.contas_pagar p, _conta c WHERE p.id = c.id), 'pago 100', 'conta fechada pelo valor certo');

SELECT ok(NOT has_function_privilege('anon', 'public.registrar_recebimento_titulo(uuid,numeric,date,uuid,text,timestamptz,text)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.registrar_pagamento_titulo(uuid,numeric,date,uuid,text,timestamptz)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.criar_acordo_parcelamento(jsonb)', 'EXECUTE'), 'visitante sem login não chama nenhuma das três');
SELECT ok(has_function_privilege('authenticated', 'public.registrar_recebimento_titulo(uuid,numeric,date,uuid,text,timestamptz,text)', 'EXECUTE'), 'a tela continua chamando a função');

SELECT * FROM finish();
ROLLBACK;
