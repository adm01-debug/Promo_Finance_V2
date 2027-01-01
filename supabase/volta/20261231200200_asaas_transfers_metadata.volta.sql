--- Volta: remove a coluna criada em 20261231200200.
--- ATENÇÃO: desfazer volta a quebrar reservar_pix_fornecedor (todo PIX a fornecedor).
--- Só use depois de restaurar a versão anterior da função, que não gravava metadata.

-- Recusa quando ha dado: a coluna guarda o que o Asaas devolveu da transferencia e
-- o extrato depende dela para achar o lancamento. Apagar calado perde o rastro.
BEGIN;

DO $g$
BEGIN
  IF EXISTS (SELECT 1 FROM public.asaas_transfers WHERE metadata IS NOT NULL) THEN
    RAISE EXCEPTION 'desfazer recusado: asaas_transfers.metadata tem dado';
  END IF;
  ALTER TABLE public.asaas_transfers DROP COLUMN IF EXISTS metadata;
END
$g$;

COMMIT;
