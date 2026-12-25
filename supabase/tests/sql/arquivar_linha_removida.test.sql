-- pgTAP: apagar ação recomendada ou crédito guarda a linha em registros_arquivados
-- (migration 20261226220000). Só em Postgres descartável, dentro de BEGIN/ROLLBACK:
--   psql "$DATABASE_URL" -f supabase/tests/sql/arquivar_linha_removida.test.sql
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(8);

CREATE TEMP TABLE _fx AS
SELECT gen_random_uuid() AS empresa, gen_random_uuid() AS acao, gen_random_uuid() AS credito;

INSERT INTO public.empresas (id, razao_social, cnpj)
SELECT empresa, 'Empresa teste arquivo', '00000000000000' FROM _fx;

INSERT INTO public.acoes_recomendadas (id, empresa_id, titulo, descricao, urgencia, fonte)
SELECT acao, empresa, 'ação marcada', 'd', 'critica', 'teste' FROM _fx;

INSERT INTO public.creditos_tributarios
  (id, empresa_id, tipo_tributo, tipo_credito, valor_base, aliquota, valor_credito,
   data_origem, competencia_origem, status)
SELECT credito, empresa, 'CBS', 'aquisicao_mercadorias', 100, 0.1, 10,
       '2027-01-02', '2027-01-01', 'estornado' FROM _fx;

DELETE FROM public.acoes_recomendadas WHERE id = (SELECT acao FROM _fx);
DELETE FROM public.creditos_tributarios WHERE id = (SELECT credito FROM _fx);

SELECT is((SELECT count(*)::int FROM public.acoes_recomendadas WHERE id = (SELECT acao FROM _fx)), 0,
  'ação sai da tabela lida pelas telas');
SELECT is((SELECT count(*)::int FROM public.creditos_tributarios WHERE id = (SELECT credito FROM _fx)), 0,
  'crédito sai da tabela que entra nos totais');
SELECT is((SELECT dados->>'urgencia' FROM public.registros_arquivados
            WHERE tabela = 'acoes_recomendadas' AND registro_id = (SELECT acao FROM _fx)),
  'critica', 'ação arquivada com o conteúdo que tinha');
SELECT is((SELECT dados->>'status' FROM public.registros_arquivados
            WHERE tabela = 'creditos_tributarios' AND registro_id = (SELECT credito FROM _fx)),
  'estornado', 'crédito estornado arquivado');

SELECT ok(NOT has_table_privilege('authenticated', 'public.registros_arquivados', 'INSERT, UPDATE, DELETE, TRUNCATE'),
  'authenticated não escreve no arquivo');
SELECT ok(NOT has_table_privilege('service_role', 'public.registros_arquivados', 'INSERT, UPDATE, DELETE, TRUNCATE'),
  'service_role não escreve no arquivo');
SELECT ok(NOT has_table_privilege('anon', 'public.registros_arquivados', 'SELECT'),
  'anon não lê o arquivo');
SELECT ok(NOT has_function_privilege('authenticated', 'public.arquivar_linha_removida()', 'EXECUTE'),
  'função do trigger não é chamável pela API');

SELECT * FROM finish();
ROLLBACK;
