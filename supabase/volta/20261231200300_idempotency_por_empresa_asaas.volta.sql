--- Volta: restaura o indice comum em (idempotency_key) que existia antes.
--- ATENCAO: desfazer volta a quebrar reservar_pix_fornecedor (ON CONFLICT sem
--- constraint correspondente) e reabre a janela de PIX duplicado.

DROP INDEX IF EXISTS public.idx_asaas_transfers_idempotency;
CREATE INDEX IF NOT EXISTS idx_asaas_transfers_idempotency
  ON public.asaas_transfers (idempotency_key);
