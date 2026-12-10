-- Cria idx_transacoes_bancarias_status, o único índice simples do caminho
-- financeiro declarado e realmente ausente em produção (etapa 144, ACH-INT-03).
--
-- Medição de 05/12/2026 contra produção: `pg_indexes` de transacoes_bancarias tem
-- 11 índices e nenhum sobre `(status)`. A coluna existe e é `text`.
--
-- A declaração original está em 20260711184034_1f997863-80ca-4589-bb4b-b3d64e48a77f.sql:3,
-- em DDL nua. A migration foi registrada em supabase_migrations.schema_migrations e o
-- índice nunca nasceu: o que confirma que a verificação pós-merge é consultar
-- pg_indexes, não ler schema_migrations.
--
-- Fica de fora o que não tem como existir: os 9 nomes ausentes que já têm índice
-- equivalente (viram lista de apelidos no gate de drift, etapa 142) e os 4 que
-- dependem de coluna/tabela inexistente (is_frete, idempotency_key, categoria,
-- conciliacao_bancaria).
--
-- `CREATE INDEX` simples, sem CONCURRENTLY, como manda AGENTS.md §4 (CONCURRENTLY
-- falha no gateway transacional). transacoes_bancarias tem poucos milhares de linhas.
-- IF NOT EXISTS, logo idempotente.

CREATE INDEX IF NOT EXISTS idx_transacoes_bancarias_status
  ON public.transacoes_bancarias USING btree (status)
  WHERE status <> 'conciliado';

ANALYZE public.transacoes_bancarias;
