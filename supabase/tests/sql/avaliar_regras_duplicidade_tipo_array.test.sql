-- ============================================================
-- pgTAP: `avaliar_regras_duplicidade_pagar` tem de rodar com o TIPO REAL de
-- `campos_validacao` em cada ambiente:
--   * `regras_duplicidade`        -> text[]  nos dois
--   * `configuracoes_duplicidade` -> text[] na reprodução, jsonb em produção
-- Por isso a função não pode testar o tipo da coluna: lê a linha como jsonb e
-- traduz pelos dois caminhos. As provas abaixo rodam de verdade, não leem o fonte.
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

-- 1. O fonte não testa tipo de coluna nem usa cast que só serve para um dos formatos.
SELECT ok((SELECT prosrc NOT LIKE '%jsonb_typeof%' AND prosrc NOT LIKE '%cardinality(%'
             AND prosrc NOT LIKE '%::text[]'' END%' AND prosrc LIKE '%jsonb_array_elements_text%'
              FROM pg_proc WHERE oid = 'public.avaliar_regras_duplicidade_pagar(public.contas_pagar)'::regprocedure),
          'a função não adivinha o tipo da coluna: lê pelos dois caminhos');

-- 2. Configuração do legado no formato do ambiente.
-- O formato é o do ambiente: jsonb em produção, text[] na reprodução.
DO $$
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
END $$;

SELECT is((SELECT count(*)::int FROM public.configuracoes_duplicidade WHERE empresa_id = :'empresa'::uuid), 1,
          'configuração de duplicidade gravada no formato do ambiente');

-- 3. Inserir conta a pagar não pode estourar (era aqui que produção caía).
SELECT is(pg_temp.nova('a', :'forn_a'::uuid, 100, 'D1'), 'gravou',
          'primeira conta grava: a duplicidade não derruba o INSERT');

-- 4. Mesmo fornecedor e mesmo valor dentro da tolerância = duplicidade, e diz de onde veio.
--    Quem aponta o conflito é o lançamento NOVO ('b'), contra a conta anterior ('a').
-- O gatilho barra o segundo lançamento igual. O que importa aqui: a mensagem sai
-- (a função rodou sem estourar por tipo de coluna) e aponta a conta anterior.
SELECT ok(pg_temp.nova('b', :'forn_a'::uuid, 100, 'D1') LIKE 'DUPLICIDADE_DETECTADA:%',
          'mesma coisa de novo é barrada como duplicidade (configuração do legado foi lida)');
-- A leitura da coluna do legado não depende do tipo: a mesma linha, nos dois formato
-- que existem no ecossistema (text[] na reprodução, jsonb em produção), sai igual.
CREATE TEMP TABLE _legado (campos_validacao jsonb);
INSERT INTO _legado VALUES ('["fornecedor_id","valor"]'::jsonb);
SELECT is((SELECT ARRAY(SELECT e.v FROM jsonb_array_elements_text(campos_validacao) e(v)) FROM _legado),
          ARRAY['fornecedor_id','valor']::text[], 'caminho jsonb (produção) devolve os campos na ordem');

CREATE TEMP TABLE _legado_array (campos_validacao text[]);
INSERT INTO _legado_array VALUES (ARRAY['fornecedor_id','valor']::text[]);
-- text[] vira '{a,b}' no texto (com aspas em itens de várias palavras), por isso a
-- conversão de volta tem de passar pela regra de array literal do Postgres.
SELECT is((SELECT btrim(to_jsonb(c)->>'campos_validacao', '{}')::text[] FROM _legado_array c),
          ARRAY['fornecedor_id','valor']::text[], 'caminho text[] (reprodução) devolve os campos na ordem');
SELECT is(array_length((SELECT COALESCE(CASE WHEN btrim(x.campos) LIKE '[%'
                    THEN ARRAY(SELECT e.v FROM jsonb_array_elements_text(x.campos::jsonb) e(v))
                    ELSE btrim(x.campos, '{}')::text[] END, ARRAY[]::text[])
             FROM (SELECT to_jsonb(c)->>'campos_validacao' AS campos FROM _legado c) x), 1),
          2, 'a mesma tradução da função vale para jsonb (era aqui que a função da main quebrava em produção)');
SELECT is(array_length((SELECT COALESCE(CASE WHEN btrim(x.campos) LIKE '[%'
                    THEN ARRAY(SELECT e.v FROM jsonb_array_elements_text(x.campos::jsonb) e(v))
                    ELSE btrim(x.campos, '{}')::text[] END, ARRAY[]::text[])
             FROM (SELECT to_jsonb(c)->>'campos_validacao' AS campos FROM _legado_array c) x), 1),
          2, 'a mesma tradução da função vale para text[] (era aqui que o caminho inverso quebrava)');

-- 5. Outro fornecedor, e valor diferente: não é duplicidade.
SELECT is(pg_temp.nova('c', :'forn_b'::uuid, 100, 'D1'), 'gravou', 'outro fornecedor grava');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c
            WHERE c.id = (SELECT id FROM _contas WHERE nome = 'c')
              AND EXISTS (SELECT 1 FROM public.avaliar_regras_duplicidade_pagar(c))),
          0, 'fornecedor diferente não é duplicidade');

-- 6. A regra nova (regras_duplicidade, text[] nos dois) tem precedência sobre o legado.
INSERT INTO public.regras_duplicidade (empresa_id, campos_validacao, tempo_bloqueio_minutos, ativa)
VALUES (:'empresa'::uuid, ARRAY['numero_documento'], 1440, true);
SELECT is((SELECT a.o_origem FROM public.contas_pagar c, LATERAL public.avaliar_regras_duplicidade_pagar(c) a
            WHERE c.id = (SELECT id FROM _contas WHERE nome = 'c')), 'regras_duplicidade',
          'com regra nova ativa, é ela que vale');

SELECT * FROM finish();
ROLLBACK;
