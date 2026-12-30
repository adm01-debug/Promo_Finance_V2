-- ============================================================
-- pgTAP: `avaliar_regras_duplicidade_pagar` tem de rodar com o TIPO REAL de
-- `campos_validacao` em cada ambiente:
--   * `regras_duplicidade`        -> text[] nos dois
--   * `configuracoes_duplicidade` -> text[] na reprodução, jsonb em produção
-- A função da main (20261222110000) usa `cardinality(text[])` e estoura em produção
-- (`function cardinality(jsonb) does not exist`); o caminho inverso da #1515 usa
-- `jsonb_array_elements_text(text[])` e estoura na reprodução. A correção lê a linha
-- com `to_jsonb()` — que entrega array JSON nos dois casos — e não testa o tipo.
--
-- Migration sob teste: 20261231221000_duplicidade_nao_estoura_por_tipo_da_coluna.sql
--   psql "$DATABASE_URL" -f supabase/tests/sql/avaliar_regras_duplicidade_tipo_array.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(11);

SELECT gen_random_uuid()::text AS eu, gen_random_uuid()::text AS empresa,
       gen_random_uuid()::text AS forn_a, gen_random_uuid()::text AS forn_b \gset

CREATE TEMP TABLE _ctx AS SELECT :'empresa'::uuid AS empresa, :'eu'::uuid AS eu;
CREATE TEMP TABLE _contas (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());

CREATE FUNCTION pg_temp.nova(p_nome text, p_forn uuid, p_valor numeric, p_doc text) RETURNS text LANGUAGE plpgsql AS $f$
DECLARE v_id uuid; v_emp uuid; v_eu uuid;
BEGIN
  SELECT empresa, eu INTO v_emp, v_eu FROM _ctx;
  INSERT INTO _contas (nome) VALUES (p_nome) RETURNING id INTO v_id;
  INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
  VALUES (v_id, '_t ' || p_nome, p_valor, current_date, 'pendente', v_emp, p_forn, v_eu, p_doc);
  RETURN 'gravou';
EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $f$;

INSERT INTO auth.users (id, email) SELECT eu, 'duplicidade@teste.invalid' FROM _ctx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, eu, '_t duplicidade', '11444777000303' FROM _ctx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id) VALUES
  (:'forn_a'::uuid, '_t dup a', '20000001000331', :'empresa'::uuid),
  (:'forn_b'::uuid, '_t dup b', '20000001000342', :'empresa'::uuid);

-- 1. O fonte não adivinha o tipo nem usa cast que só serve para um formato.
SELECT ok((SELECT prosrc NOT LIKE '%jsonb_typeof(c.%' AND prosrc NOT LIKE '%cardinality(%'
             AND prosrc NOT LIKE '%::text[]' AND prosrc LIKE '%to_jsonb(%'
              FROM pg_proc WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
          'a função não adivinha o tipo da coluna: lê pelos dois formatos com to_jsonb()');

-- 2. Configuração do legado no formato do ambiente.
DO $d$
DECLARE v_tipo text;
BEGIN
  SELECT data_type INTO v_tipo FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'configuracoes_duplicidade' AND column_name = 'campos_validacao';
  IF v_tipo = 'jsonb' THEN
    INSERT INTO public.configuracoes_duplicidade (empresa_id, campos_validacao, tolerancia_dias, ativo, versao)
    SELECT empresa, '["fornecedor_id","valor"]'::jsonb, 30, true, 1 FROM _ctx;
  ELSE
    INSERT INTO public.configuracoes_duplicidade (empresa_id, campos_validacao, tolerancia_dias, ativo, versao)
    SELECT empresa, ARRAY['fornecedor_id','valor']::text[], 30, true, 1 FROM _ctx;
  END IF;
END $d$;
SELECT is((SELECT count(*)::int FROM public.configuracoes_duplicidade WHERE empresa_id = (SELECT empresa FROM _ctx)), 1,
          'configuração de duplicidade gravada no formato do ambiente');

-- 3. Inserir conta a pagar não pode estourar (era aqui que produção caía).
SELECT is(pg_temp.nova('a', :'forn_a'::uuid, 100, 'D1'), 'gravou',
          'primeira conta grava: a duplicidade não derruba o INSERT');

-- 4. O mesmo lançamento de novo é barrado, com mensagem que aponta a conta anterior.
--    (O índice único idx_contas_pagar_prevent_duplicates também impede a duplicata;
--     a mensagem, porém, vem daqui — é o que prova que a função rodou sem estourar.)
--    Mesmo documento D1, mesmo fornecedor e mesmo valor. A mensagem cita a conta
--    anterior por nome: é a prova de que a configuração de duplicidade foi lida.
CREATE TEMP TABLE _forn_a AS SELECT :'forn_a'::uuid AS id;
DO $t$
DECLARE v_msg text; v_forn uuid;
BEGIN
  SELECT id INTO v_forn FROM _forn_a;
  BEGIN
    PERFORM pg_temp.nova('b', v_forn, 100, 'D1');
    v_msg := 'gravou (não barrou)';
  EXCEPTION WHEN OTHERS THEN v_msg := SQLERRM; END;
  IF v_msg LIKE 'DUPLICIDADE_DETECTADA:%_t a%' THEN
    PERFORM ok(true, 'mesma coisa de novo é barrada e a mensagem aponta a conta anterior');
  ELSE
    PERFORM ok(false, 'mesma coisa de novo é barrada e a mensagem aponta a conta anterior');
    RAISE NOTICE 'recebido: %', v_msg;
  END IF;
END $t$;

-- 5. A configuração do legado foi lida: os campos aparecem na avaliação.
--    A conta 'c' (outro fornecedor) não é duplicidade, mas devolve a regra avaliada
--    quando o fornecedor confere: por isso a prova usa 'b', logo após o bloqueio.
SELECT is((SELECT o_conflito_id FROM public.avaliar_regras_duplicidade_pagar(
              (SELECT c FROM public.contas_pagar c WHERE c.id = (SELECT id FROM _contas WHERE nome = 'a')))),
          NULL::uuid, 'conta avaliada sozinha não é duplicidade de si mesma');

--    Conta gravada sem passar pelo gatilho e avaliada depois: a função tem de
--    apontar o conflito e a origem (é o mesmo caminho que o gatilho usa).
SET LOCAL session_replication_role = replica;
INSERT INTO _contas (nome) VALUES ('d');
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
SELECT id, '_t d', 150, current_date, 'pendente', empresa, :'forn_a'::uuid, eu, 'D7' FROM _contas CROSS JOIN _ctx WHERE nome = 'd';
SET LOCAL session_replication_role = origin;
INSERT INTO public.contas_pagar (descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, user_id, numero_documento)
SELECT '_t b', 100, current_date, 'pendente', empresa, :'forn_a'::uuid, eu, 'D1' FROM _ctx;
SELECT is((SELECT o_origem FROM public.avaliar_regras_duplicidade_pagar(
              (SELECT c FROM public.contas_pagar c WHERE c.id = (SELECT id FROM _contas WHERE nome = 'b')))),
          'configuracoes_duplicidade',
          'a conta nova devolve a origem: a configuração do legado');

-- 6. A coluna do legado nos DOIS formatos vira o mesmo array (é o núcleo da correção).
SELECT is((SELECT ARRAY(SELECT e.v FROM jsonb_array_elements_text(to_jsonb(t) -> 'campos_validacao') e(v))
             FROM (SELECT '["fornecedor_id","valor"]'::jsonb AS campos_validacao) t),
          ARRAY['fornecedor_id','valor']::text[], 'leitura por to_jsonb() de jsonb (produção) devolve os campos');

SELECT is((SELECT ARRAY(SELECT e.v FROM jsonb_array_elements_text(
                       CASE jsonb_typeof(to_jsonb(t) -> 'campos_validacao')
                         WHEN 'array' THEN to_jsonb(t) -> 'campos_validacao'
                         WHEN 'string' THEN (to_jsonb(t) ->> 'campos_validacao')::jsonb END) e(v))
             FROM (SELECT ARRAY['fornecedor_id','valor']::text[] AS campos_validacao) t),
          ARRAY['fornecedor_id','valor']::text[], 'leitura por to_jsonb() de text[] (reprodução) devolve os campos');

-- 7. Outro fornecedor não é duplicidade.
SELECT is(pg_temp.nova('c', :'forn_b'::uuid, 100, 'D1'), 'gravou', 'outro fornecedor grava');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c
            WHERE c.id = (SELECT id FROM _contas WHERE nome = 'c')
              AND EXISTS (SELECT 1 FROM public.avaliar_regras_duplicidade_pagar(c))),
          0, 'fornecedor diferente não é duplicidade');

-- 8. A regra nova (regras_duplicidade, text[] nos dois) tem precedência sobre o legado.
INSERT INTO public.regras_duplicidade (empresa_id, campos_validacao, tempo_bloqueio_minutos, ativa)
SELECT empresa, ARRAY['numero_documento'], 1440, true FROM _ctx;
SELECT is((SELECT a.o_origem FROM public.contas_pagar c, LATERAL public.avaliar_regras_duplicidade_pagar(c) a
            WHERE c.id = (SELECT id FROM _contas WHERE nome = 'c')), 'regras_duplicidade',
          'com regra nova ativa, é ela que vale');

SELECT * FROM finish();
ROLLBACK;
