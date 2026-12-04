-- 18_drift_indices.sql (etapa 142)
-- Drift de índice do caminho financeiro: o que as migrations declaram x o que
-- existe de verdade. Mede por DEFINIÇÃO (colunas e predicado), não por nome —
-- o mesmo índice com outro nome não conta como ausente.
--
-- Listas canônicas (APELIDOS / INALCANCAVEIS / AUSENCIAS_CONHECIDAS) e a
-- explicação de cada entrada vivem em scripts/security/index-drift.mjs.
-- Este arquivo é o espelho SQL delas: quando a lista muda, este arquivo muda no
-- mesmo PR, senão o gate estático (node --test) reclama.
--
-- Formato de saída: nome<TAB>pass|fail<TAB>esperado<TAB>atual<TAB>detalhe

\pset tuples_only on
\pset format unaligned
\pset fieldsep '\t'

WITH catalogo AS (
  SELECT tablename AS tabela, indexname AS indice,
         regexp_replace(
           lower(regexp_replace(indexdef, '^CREATE (UNIQUE )?INDEX \S+ ON (\S+\.)?\S+ USING ', '')),
           '[()''"\s]', '', 'g'
         ) AS assinatura
  FROM pg_indexes
  WHERE schemaname = 'public'
),
apelidos(declarado, tabela, real, assinatura) AS (VALUES
  ('idx_contas_pagar_data_vencimento',   'contas_pagar',          'idx_contas_pagar_vencimento',        'btreedata_vencimento'),
  ('idx_contas_pagar_empresa',           'contas_pagar',          'idx_contas_pagar_empresa_id',        'btreeempresa_id'),
  ('idx_contas_pagar_fornecedor',        'contas_pagar',          'idx_contas_pagar_fornecedor_id',     'btreefornecedor_id'),
  ('idx_contas_pagar_fornecedor_id_fk',  'contas_pagar',          'idx_contas_pagar_fornecedor_id',     'btreefornecedor_id'),
  ('idx_contas_receber_cliente',         'contas_receber',        'idx_contas_receber_cliente_id',      'btreecliente_id'),
  ('idx_contas_receber_data_vencimento', 'contas_receber',        'idx_contas_receber_vencimento',      'btreedata_vencimento'),
  ('idx_contas_receber_empresa',         'contas_receber',        'idx_contas_receber_empresa_id',      'btreeempresa_id'),
  ('idx_movimentacoes_conta_bancaria_id_fk', 'movimentacoes',     'idx_movimentacoes_conta_bancaria_id', 'btreeconta_bancaria_id'),
  ('idx_movimentacoes_empresa_id_fk',    'movimentacoes',         'idx_movimentacoes_empresa_id',       'btreeempresa_id')
),
ausencias(declarado, tabela, etapa) AS (VALUES
  ('idx_transacoes_bancarias_status', 'transacoes_bancarias', 144)
),
inalcancaveis(declarado, motivo) AS (VALUES
  ('idx_contas_pagar_frete',        'coluna contas_pagar.is_frete nao existe'),
  ('idx_contas_pagar_idempotency',  'coluna contas_pagar.idempotency_key nao existe (etapa 139)'),
  ('idx_contas_pagar_name_prevent_duplicates', 'coluna contas_pagar.fornecedor_nome nao existe'),
  ('idx_contas_receber_categoria',  'coluna contas_receber.categoria nao existe'),
  ('idx_conciliacao_data',          'tabela public.conciliacao_bancaria nao existe')
),
assercoes AS (
  SELECT 'apelido.' || a.declarado AS nome,
         (c.assinatura IS NOT DISTINCT FROM a.assinatura) AS passa,
         a.real || ' ' || a.assinatura AS esperado,
         COALESCE(c.assinatura, 'ausente') AS atual,
         CASE WHEN c.assinatura IS NOT DISTINCT FROM a.assinatura
              THEN 'coberto por ' || a.real
              ELSE 'declarado e coberto por ' || a.real || ', mas a definicao divergiu'
         END AS detalhe
  FROM apelidos a
  LEFT JOIN catalogo c ON c.tabela = a.tabela AND c.indice = a.real
  UNION ALL
  SELECT 'ausencia.' || a.declarado,
         c.indice IS NULL,
         'ausente ate a etapa',
         CASE WHEN c.indice IS NULL THEN 'ausente' ELSE 'existe' END,
         'etapa ' || a.etapa || ' cria; ao criar, remova a entrada de AUSENCIAS_CONHECIDAS'
  FROM ausencias a
  LEFT JOIN catalogo c ON c.tabela = a.tabela AND c.indice = a.declarado
  UNION ALL
  SELECT 'inalcancavel.' || i.declarado,
         c.indice IS NULL,
         'ausente (objeto base nao existe)',
         CASE WHEN c.indice IS NULL THEN 'ausente' ELSE 'existe' END,
         i.motivo
  FROM inalcancaveis i
  LEFT JOIN catalogo c ON c.indice = i.declarado
)
SELECT nome, CASE WHEN passa THEN 'pass' ELSE 'fail' END, esperado, atual, detalhe
FROM assercoes
ORDER BY nome;
