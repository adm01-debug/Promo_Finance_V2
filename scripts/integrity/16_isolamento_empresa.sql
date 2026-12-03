-- 16_isolamento_empresa.sql — inventário do isolamento multi-empresa (achado ACH-DB-01).
--
-- Métrica binária: tabela `public` que tem coluna `empresa_id` e cuja lista de
-- policies não cita `empresa_acessivel(` em `qual` nem em `with_check`.
-- Tabela que já cita o predicado sai da lista, mesmo que ainda tenha policies
-- legadas — nesse caso o que fecha a etapa de lote é a contagem dupla (etapa 004).
--
-- `empresa_acessivel(` dentro de `EXISTS (...)` conta como citação (o casamento
-- é textual), então sub-tabelas que delegam o isolamento à tabela-mãe ficam
-- fora do inventário pelo mesmo critério do achado.
--
-- Baseline: 51 tabelas fora do predicado, medido em produção (projeto
-- bwwbeyolnnzppeuhgkcd) em 2026-12-03. O plano citava 58 tabelas medidas em
-- 2026-11-22; a diferença está registrada em `docs/qa/05-PROGRESSO.md` (etapa
-- 001). Esta assertion é de inventário: o valor `expected` acompanha o número
-- medido e deve cair conforme as etapas de lote fecharem cada tabela.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH tab AS (
  SELECT c.table_name
  FROM information_schema.columns c
  JOIN information_schema.tables t
    ON t.table_schema = c.table_schema
   AND t.table_name = c.table_name
   AND t.table_type = 'BASE TABLE'
  WHERE c.table_schema = 'public'
    AND c.column_name = 'empresa_id'
),
fora_do_predicado AS (
  SELECT tab.table_name
  FROM tab
  JOIN pg_policies p
    ON p.schemaname = 'public'
   AND p.tablename = tab.table_name
  GROUP BY tab.table_name
  HAVING max(
    CASE
      WHEN COALESCE(p.qual, '') LIKE '%empresa_acessivel(%'
        OR COALESCE(p.with_check, '') LIKE '%empresa_acessivel(%'
      THEN 1 ELSE 0
    END
  ) = 0
)
SELECT
  'rls.empresa_id_fora_do_predicado_unico'::text AS check,
  count(*)::text AS actual,
  '51'::text AS expected,
  CASE WHEN count(*) = 51 THEN 'pass' ELSE 'fail' END AS veredito,
  COALESCE(
    string_agg(table_name, ', ' ORDER BY table_name),
    'nenhuma tabela fora do predicado'
  )::text AS detail
FROM fora_do_predicado;
