CREATE UNIQUE INDEX IF NOT EXISTS idx_asaas_transfers_idempotency ON public.asaas_transfers (empresa_id, idempotency_key) NULLS NOT DISTINCT;

COMMENT ON INDEX public.idx_asaas_transfers_idempotency IS 'Trava anti-duplicata de PIX: uma transferencia por (empresa_id, idempotency_key). Arbitro da concorrencia do case transferir_pix de asaas-proxy.';
