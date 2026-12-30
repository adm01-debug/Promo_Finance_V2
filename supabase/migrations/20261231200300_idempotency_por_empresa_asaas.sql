--- ============================================================================
--- Trava anti-PIX-duplo de asaas_transfers: o índice único que nunca foi criado
--- ============================================================================
--- Causa: 20260508181512 criou `idx_asaas_transfers_idempotency` como índice
--- comum, só em (idempotency_key). A 20261201131000 tentou trocá-lo pelo único
---   CREATE UNIQUE INDEX IF NOT EXISTS idx_asaas_transfers_idempotency
---     ON (empresa_id, idempotency_key) NULLS NOT DISTINCT;
--- com o MESMO nome -- e `IF NOT EXISTS` viu o índice antigo e não criou nada.
--- O banco ficou com índice não-único, sem UNIQUE em (empresa_id, idempotency_key).
---
--- Consequência dupla:
---   1. reservar_pix_fornecedor() faz
---        INSERT ... ON CONFLICT (empresa_id, idempotency_key) DO NOTHING
---      e aborta com "there is no unique or exclusion constraint matching the
---      ON CONFLICT specification" -- TODO PIX a fornecedor morre.
---   2. sem o índice, a única barreira contra PIX repetido era o SELECT+INSERT
---      do asaas-proxy; duas requisições concorrentes com a mesma chave chamam
---      POST /transfers e o dinheiro sai duas vezes.
---
--- Correção: derrubar o índice antigo e criar o único, com o nome e a definição
--- que a 20261201131000 já documentava (empresa_id primeiro, NULLS NOT DISTINCT).
--- Tabela com 0 linhas no replay e nos grupos duplicados; recusa linha
--- existente só se houver duplicata real, que então precisa ser tratada antes.
--- Idempotente: só age se o índice existente ainda não for o único por empresa.
---
--- Sem CONCURRENTLY (falha no gateway transacional, AGENTS §4).

DO $idx$
DECLARE
  v_def text;
BEGIN
  SELECT indexdef INTO v_def
    FROM pg_indexes
   WHERE schemaname = 'public'
     AND tablename  = 'asaas_transfers'
     AND indexname  = 'idx_asaas_transfers_idempotency';

  IF v_def IS NOT NULL
     AND v_def LIKE 'CREATE UNIQUE INDEX%'
     AND v_def LIKE '%(empresa_id, idempotency_key)%' THEN
    RAISE NOTICE 'asaas_transfers: indice unico por empresa ja existe, nada a fazer';
    RETURN;
  END IF;

  EXECUTE 'DROP INDEX IF EXISTS public.idx_asaas_transfers_idempotency';

  CREATE UNIQUE INDEX idx_asaas_transfers_idempotency
    ON public.asaas_transfers (empresa_id, idempotency_key) NULLS NOT DISTINCT;
END
$idx$;

COMMENT ON INDEX public.idx_asaas_transfers_idempotency IS
  'Trava anti-duplicata de PIX: uma transferencia por (empresa_id, idempotency_key). Arbitro da concorrencia do case transferir_pix de asaas-proxy.';
