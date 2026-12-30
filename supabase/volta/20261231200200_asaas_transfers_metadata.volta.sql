--- Volta: remove a coluna criada em 20261231200200.
--- ATENÇÃO: desfazer volta a quebrar reservar_pix_fornecedor (todo PIX a fornecedor).
--- Só use depois de restaurar a versão anterior da função, que não gravava metadata.

ALTER TABLE public.asaas_transfers
  DROP COLUMN IF EXISTS metadata;
