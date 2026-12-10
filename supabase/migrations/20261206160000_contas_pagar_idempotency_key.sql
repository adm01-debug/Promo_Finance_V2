-- Etapa 139 (docs/qa/04-PLANO.md) / ACH-INT-02: entrega a chave de idempotência que a
-- migration 20260508200043 declarou e nunca aplicou.
--
-- Medição de produção (2026-12-01, conferida em 2026-12-05):
--   col_idempotency_key = 0 · idx_contas_pagar_idempotency = 0
-- A migration 20260508200043:22-24 colocou o ALTER dentro de `DO $$ IF NOT EXISTS ... END $$`
-- e foi registrada em schema_migrations sem executar. O front já assume a coluna
-- (DuplicateButton.tsx:25 desestrutura `idempotency_key`), mas o banco não a tem.
--
-- A declaração original era `UNIQUE (idempotency_key)` — GLOBAL, sem empresa_id. Neste
-- sistema isso colide entre empresas (AGENTS §4: isolamento por empresa_id), então o
-- índice aqui é liderado por empresa_id.
--
-- `NULLS NOT DISTINCT` pelo mesmo motivo já escrito em
-- 20261117232000_indices_anti_duplicata_contas.sql: `contas_pagar.empresa_id` aceita NULL,
-- e sem a cláusula duas linhas com empresa_id NULL e a mesma chave passariam pelo índice
-- parcial — o DEFAULT de btree é NULLS DISTINCT, que trata cada NULL como distinto.
--
-- Sem CONCURRENTLY: o gateway de DDL roda em transação (AGENTS §4). A coluna nasce toda
-- NULL e o índice é parcial (`WHERE idempotency_key IS NOT NULL`), então não indexa linha
-- nenhuma e o bloqueio de escrita é desprezível.
--
-- Fora desta migration, de propósito: `is_frete`/`idx_contas_pagar_frete` (objeto de outra
-- etapa) e a função/trigger de validação de duplicidade (etapa 216).

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_contas_pagar_idempotency
  ON public.contas_pagar (empresa_id, idempotency_key)
  NULLS NOT DISTINCT
  WHERE idempotency_key IS NOT NULL;

COMMENT ON COLUMN public.contas_pagar.idempotency_key IS
  'Chave de idempotência da criação do título (etapa 139). Unicidade por empresa via idx_contas_pagar_idempotency.';
