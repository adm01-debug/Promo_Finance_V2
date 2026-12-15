-- 17_fk_sem_indice.sql -- gate de FK sem indice (achado ACH-DB-10, etapa 035).
--
-- Metrica binaria: chave estrangeira de `public` cuja PRIMEIRA coluna de
-- `conkey` nao e a primeira coluna de nenhum indice valido da tabela filha.
-- O Postgres nao cria indice de FK sozinho; sem ele, todo DELETE/UPDATE no
-- pai vira Seq Scan da filha para checar a constraint.
--
-- Uma linha por FK sem indice, veredito `fail`; nenhuma linha = `pass`.
-- A coluna `veredito` vem por ultimo para o CI achar com `grep -P '\tfail\t'`.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH fk AS (
  SELECT c.oid                                  AS con_oid,
         c.conrelid                             AS filha_oid,
         c.conrelid::regclass::text             AS tabela,
         c.conname                              AS constraint_name,
         c.confrelid::regclass::text            AS pai,
         a.attname                              AS coluna,
         k.attnum                               AS attnum
  FROM pg_constraint c
  JOIN unnest(c.conkey) WITH ORDINALITY k(attnum, ord) ON k.ord = 1
  JOIN pg_attribute a
    ON a.attrelid = c.conrelid
   AND a.attnum   = k.attnum
  WHERE c.contype      = 'f'
    AND c.connamespace = 'public'::regnamespace
),
sem_indice AS (
  SELECT fk.tabela, fk.constraint_name, fk.coluna, fk.pai
  FROM fk
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_index i
    WHERE i.indrelid   = fk.filha_oid
      AND i.indisvalid
      AND (i.indkey::int2[])[0] = fk.attnum
  )
)
SELECT 'rls.fk_sem_indice'::text  AS metrica,
       count(*)::bigint           AS valor,
       0::bigint                  AS expected,
       CASE WHEN count(*) = 0 THEN 'pass' ELSE 'fail' END AS veredito,
       coalesce(string_agg(tabela || '.' || coluna, ', ' ORDER BY tabela, coluna), '') AS detalhe
FROM sem_indice;
