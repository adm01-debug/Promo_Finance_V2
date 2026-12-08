-- 17_tenant_empresa_id.sql — Gate #36: obrigatoriedade e integridade da chave
-- de tenant (empresa_id) nas tabelas de public.
--
-- Por que existe: o isolamento entre empresas depende de empresa_id. RLS em
-- policy permissiva soma em OR (e uma policy com USING (true) anula as demais),
-- por isso este gate mede a ESTRUTURA da coluna — nulabilidade e FK — e não a
-- policy: coluna nula ou sem FK nunca é alcançada por nenhuma policy.
-- A suíte cobria RLS, grants, SECURITY DEFINER, views, índices, PII e retenção,
-- mas nada impedia a próxima tabela de nascer com empresa_id nullable e sem FK.
--
-- Três assertions (ratchet com scripts/integrity/baseline/allowed-empresa-id-nullable.json):
--   1. toda tabela base com empresa_id tem a coluna NOT NULL, salvo isenção declarada;
--   2. toda tabela base com empresa_id tem FK dessa coluna para public.empresas,
--      salvo isenção declarada;
--   3. nenhuma isenção é órfã (tabela inexistente, tabela sem empresa_id) nem
--      divergente (isenção para algo que já está conforme) — a lista só encolhe.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH baseline AS (
  SELECT elem->>'tabela' AS tabela, elem->>'dimensao' AS dimensao
  FROM jsonb_array_elements(
         (COALESCE(NULLIF(:'allow_empresa_nullable', ''), '{"allowed":[]}')::jsonb
          -> 'allowed')::jsonb
       ) AS elem
),
tabelas_tenant AS (
  SELECT c.oid, c.relname::text AS tabela,
         a.attnotnull,
         EXISTS (
           SELECT 1
           FROM pg_constraint k
           JOIN pg_attribute a2
             ON a2.attrelid = k.conrelid AND a2.attnum = ANY (k.conkey)
           WHERE k.conrelid = c.oid
             AND k.contype = 'f'
             AND k.confrelid = 'public.empresas'::regclass
             AND a2.attname = 'empresa_id'
         ) AS tem_fk
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_attribute a
    ON a.attrelid = c.oid AND a.attname = 'empresa_id'
   AND a.attnum > 0 AND NOT a.attisdropped
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
),
-- Isenção declarada para "not_null" não cobre linha em que a coluna já é NOT NULL.
sem_not_null AS (
  SELECT count(*) AS n,
         string_agg(t.tabela, ', ' ORDER BY t.tabela) AS list
  FROM tabelas_tenant t
  WHERE NOT t.attnotnull
    AND NOT EXISTS (
      SELECT 1 FROM baseline b
      WHERE b.tabela = t.tabela AND b.dimensao = 'not_null'
    )
),
sem_fk AS (
  SELECT count(*) AS n,
         string_agg(t.tabela, ', ' ORDER BY t.tabela) AS list
  FROM tabelas_tenant t
  WHERE NOT t.tem_fk
    AND NOT EXISTS (
      SELECT 1 FROM baseline b
      WHERE b.tabela = t.tabela AND b.dimensao = 'fk_empresas'
    )
),
-- Isenção órfã: a tabela não existe (ou não tem empresa_id) em public.
isencao_orfa AS (
  SELECT count(*) AS n,
         string_agg(b.tabela || ':' || b.dimensao, ', ' ORDER BY b.tabela) AS list
  FROM baseline b
  WHERE NOT EXISTS (
    SELECT 1 FROM tabelas_tenant t WHERE t.tabela = b.tabela
  )
),
-- Isenção divergente: a tabela já está conforme naquela dimensão (dívida paga).
isencao_divergente AS (
  SELECT count(*) AS n,
         string_agg(b.tabela || ':' || b.dimensao, ', ' ORDER BY b.tabela) AS list
  FROM baseline b
  JOIN tabelas_tenant t ON t.tabela = b.tabela
  WHERE (b.dimensao = 'not_null' AND t.attnotnull)
     OR (b.dimensao = 'fk_empresas' AND t.tem_fk)
)
SELECT * FROM (
  SELECT 'tenant_empresa_id.empresa_id_not_null',
         CASE WHEN n = 0 THEN 'pass' ELSE 'fail' END,
         '0', n::text,
         CASE WHEN n = 0
              THEN 'toda tabela com empresa_id tem a coluna NOT NULL ou isenção declarada'
              ELSE 'empresa_id nullable sem isenção: ' || COALESCE(list, '') END
    FROM sem_not_null
  UNION ALL
  SELECT 'tenant_empresa_id.empresa_id_fk_empresas',
         CASE WHEN n = 0 THEN 'pass' ELSE 'fail' END,
         '0', n::text,
         CASE WHEN n = 0
              THEN 'toda tabela com empresa_id tem FK para public.empresas ou isenção declarada'
              ELSE 'empresa_id sem FK para empresas: ' || COALESCE(list, '') END
    FROM sem_fk
  UNION ALL
  SELECT 'tenant_empresa_id.isencoes_validas',
         CASE WHEN isencao_orfa.n + isencao_divergente.n = 0 THEN 'pass' ELSE 'fail' END,
         '0', (isencao_orfa.n + isencao_divergente.n)::text,
         CASE WHEN isencao_orfa.n + isencao_divergente.n = 0
              THEN 'nenhuma isenção órfã ou divergente na allowlist'
              ELSE 'isenção sem tabela/coluna: ' || COALESCE(isencao_orfa.list, '')
                   || ' | isenção já conforme (remover da allowlist): '
                   || COALESCE(isencao_divergente.list, '') END
    FROM isencao_orfa, isencao_divergente
) x;