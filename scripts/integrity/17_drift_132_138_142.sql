-- Etapas 132 / 138 / 142: deriva de estado entre as migrations e producao.
-- Roda em producao apenas LEITURA. Saida: uma linha por divergencia.
\pset format aligned
\echo '== Etapa 132: titulos quitados sem valor pago e sem movimentacao de caixa =='
SELECT 'contas_pagar' AS tabela, id, valor, data_pagamento
  FROM contas_pagar
 WHERE status = 'pago' AND COALESCE(valor_pago, 0) = 0
UNION ALL
SELECT 'contas_receber', id, valor, data_recebimento
  FROM contas_receber
 WHERE status = 'recebido' AND COALESCE(valor_recebido, 0) = 0
ORDER BY tabela, id;

\echo '== Etapa 138: objetos de 20260508200043_a00525d1 que nao existem =='
SELECT obj, presente
  FROM (VALUES
    ('coluna contas_pagar.idempotency_key',
      (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'contas_pagar'
          AND column_name = 'idempotency_key')),
    ('coluna contas_pagar.is_frete',
      (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'contas_pagar'
          AND column_name = 'is_frete')),
    ('funcao validar_contas_pagar',
      (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'validar_contas_pagar'))
  ) AS t(obj, presente)
 WHERE presente = 0;

\echo '== Etapa 142: indices do caminho financeiro declarados e ausentes =='
SELECT i.nome
  FROM (VALUES
    ('idx_conciliacao_data'),
    ('idx_contas_pagar_data_vencimento'),
    ('idx_contas_pagar_empresa'),
    ('idx_contas_pagar_fornecedor'),
    ('idx_contas_pagar_fornecedor_id_fk'),
    ('idx_contas_pagar_frete'),
    ('idx_contas_receber_data_vencimento'),
    ('idx_contas_receber_empresa'),
    ('idx_contas_receber_cliente'),
    ('idx_movimentacoes_conta_pagar'),
    ('idx_movimentacoes_conta_receber'),
    ('idx_movimentacoes_empresa_data'),
    ('idx_acordos_empresa'),
    ('idx_acordos_cliente'),
    ('idx_boletos_conta_receber')
  ) AS i(nome)
 WHERE NOT EXISTS (
   SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = i.nome
 );