-- Liga o índice UNIQUE anti-duplicata de asaas_transfers, declarado no schema
-- em 2026-05-08 e nunca existente em produção.
--
-- O que o schema promete e o banco não tem:
-- 20260508181512_4b79f7b1-c790-4c0e-b93a-106129f2702d.sql:10 declara
-- `idempotency_key TEXT UNIQUE NOT NULL`. A migration consta de
-- supabase_migrations.schema_migrations, mas nada disso chegou ao banco.
-- Medido em produção em 2026-12-01, antes desta migration:
--   indexes de asaas_transfers -> asaas_transfers_pkey,
--     asaas_transfers_asaas_id_key, idx_asaas_transfers_empresa_id,
--     idx_asaas_transfers_user_id  (nenhum em idempotency_key)
--   pg_attribute.attnotnull de idempotency_key -> false
--   count(*) de asaas_transfers -> 0 linhas
--   grupos (empresa_id, idempotency_key) com count(*) > 1 -> 0
--
-- Por que importa: a única barreira contra PIX repetido é o read-then-write de
-- supabase/functions/asaas-proxy/index.ts:737-747 (SELECT + maybeSingle antes
-- do INSERT, com a chamada ao provedor no meio). Duas requisições concorrentes
-- com a mesma idempotency_key -- duplo clique, retry de rede, reprocessamento
-- de fila -- leem vazio, as duas chamam POST /transfers e o dinheiro sai duas
-- vezes. Janela de concorrência não se fecha no cliente: a garantia tem de
-- estar no banco.
--
-- Isolamento por empresa (AGENTS §4): a chave começa em empresa_id. Índice só
-- em idempotency_key recusaria com 23505 o PIX legítimo da segunda empresa que
-- gerasse a mesma chave.
--
-- NULLS NOT DISTINCT: as DUAS colunas da chave aceitam NULL hoje
-- (information_schema.columns: empresa_id=YES, idempotency_key=YES) e UNIQUE
-- trata NULL como distinto, então sem a cláusula duas linhas idênticas com
-- qualquer das duas em NULL -- escrita de serviço ou SQL administrativo, fora
-- das policies -- passariam pelo índice. Postgres 17.6 em produção suporta a
-- cláusula (PG >= 15); outros dois índices do schema já a usam.
--
-- NOT NULL em idempotency_key fica FORA desta migration de propósito: exige
-- medir os outros escritores da tabela antes, e o índice já entrega a garantia
-- que importa. Nada é apagado, nenhuma policy muda (policies permissivas somam
-- em OR: policy nova aqui abriria acesso em vez de fechar).
--
-- Replay: com 0 linhas e 0 grupos duplicados a criação é instantânea e não
-- recusa linha existente. Idempotente por IF NOT EXISTS. Sem CONCURRENTLY
-- (falha no gateway transacional, AGENTS §4).

CREATE UNIQUE INDEX IF NOT EXISTS idx_asaas_transfers_idempotency
  ON public.asaas_transfers (empresa_id, idempotency_key) NULLS NOT DISTINCT;

COMMENT ON INDEX public.idx_asaas_transfers_idempotency IS
  'Trava anti-duplicata de PIX: uma transferência por (empresa_id, idempotency_key). Arbitro da concorrencia do case transferir_pix de asaas-proxy.';
