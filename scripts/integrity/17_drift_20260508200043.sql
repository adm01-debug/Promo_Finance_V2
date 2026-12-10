-- 17_drift_20260508200043.sql — Etapa 138 / ACH-INT-02: mede o drift da
-- migration 20260508200043 no banco em que o passo roda.
--
-- Aquela migration está REGISTRADA como aplicada, mas o DDL que ela declara vive
-- dentro de `DO $$ ... IF NOT EXISTS (...) THEN ... END IF; END $$`. Quando o
-- bloco não é executado, o guarda "esconde" o vazamento: o registro em
-- `schema_migrations` diz "aplicada" e nenhum objeto existe. Este passo lista,
-- objeto por objeto, o que o arquivo promete e o que o banco entrega.
--
-- Somente leitura. Nenhum DDL, nenhuma escrita. Formato igual a 10_tenant_indexes.sql:
-- uma linha por asserção, `nome<TAB>pass|fail<TAB>esperado<TAB>atual<TAB>detalhe`.
--
-- Esperado hoje (medido em produção 2026-12-01): os 5 objetos da migration em
-- `fail` e a contagem de `bloqueios_duplicidade` em 6. Um `pass` aqui significa
-- que o estado mudou desde a medição — anote o valor novo em docs/qa/05-PROGRESSO.md
-- antes de seguir para as etapas 139/140/141.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '\t'

WITH medido AS (
  SELECT
    (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'contas_pagar'
        AND column_name = 'idempotency_key') AS col_idem,
    (SELECT count(*) FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'i'
        AND c.relname = 'idx_contas_pagar_idempotency') AS idx_idem,
    (SELECT count(*) FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'validar_duplicidade_financeira') AS fn,
    (SELECT count(*) FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relname = 'contas_pagar' AND t.tgname = 'trg_validar_duplicidade_pagar'
        AND NOT t.tgisinternal) AS trg,
    (SELECT count(*) FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'bloqueios_duplicidade'
        AND policyname = 'Empresas podem ver seus bloqueios') AS pol,
    (SELECT count(*) FROM public.bloqueios_duplicidade) AS linhas
)
SELECT 'drift_20260508200043.coluna_idempotency_key',
       CASE WHEN col_idem = 0 THEN 'fail' ELSE 'pass' END,
       '0 (ausente — a migration não entregou)', col_idem::text,
       'contas_pagar.idempotency_key é prometida por 20260508200043:22-23'
  FROM medido
UNION ALL
SELECT 'drift_20260508200043.indice_idempotency',
       CASE WHEN idx_idem = 0 THEN 'fail' ELSE 'pass' END,
       '0 (ausente — a migration não entregou)', idx_idem::text,
       'idx_contas_pagar_idempotency é prometido por 20260508200043:24'
  FROM medido
UNION ALL
SELECT 'drift_20260508200043.funcao_validar_duplicidade',
       CASE WHEN fn = 0 THEN 'fail' ELSE 'pass' END,
       '0 (ausente — a migration não entregou)', fn::text,
       'public.validar_duplicidade_financeira é declarada em 20260508200043:29'
  FROM medido
UNION ALL
SELECT 'drift_20260508200043.trigger_validar_duplicidade',
       CASE WHEN trg = 0 THEN 'fail' ELSE 'pass' END,
       '0 (ausente — a migration não entregou)', trg::text,
       'trg_validar_duplicidade_pagar é declarado em 20260508200043:78-81'
  FROM medido
UNION ALL
SELECT 'drift_20260508200043.policy_bloqueios_select',
       CASE WHEN pol = 0 THEN 'fail' ELSE 'pass' END,
       '0 (ausente — a migration não entregou)', pol::text,
       'policy "Empresas podem ver seus bloqueios" é declarada em 20260508200043:15-16'
  FROM medido
UNION ALL
SELECT 'drift_20260508200043.bloqueios_duplicidade_linhas',
       CASE WHEN linhas = 6 THEN 'pass' ELSE 'fail' END,
       '6 (seed, sem escritor em src/)', linhas::text,
       'tabela lida por useBloqueiosData.ts e DashboardExecutivo.tsx, sem escritor'
  FROM medido;
